import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { count, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { TOKEN_TRANSPORT_BODY, TOKEN_TRANSPORT_HEADER } from '@gymos/core';
import { newId, schema as s, seed, type Db } from '@gymos/db';
import { hashPassword, resetPrincipalCache } from '@gymos/modules/identity';
import {
  resetManifestCache,
  resetRegistryCache,
  tenantManifestSchema,
} from '@gymos/modules/tenancy';
import { buildApp, type App } from '../src/app';

const JWT_SECRET = 'a-test-jwt-access-secret-that-is-long-enough';
const PASSWORD = 'caller-mistakes-password';
const JSON_TYPE = { 'content-type': 'application/json' };

const manifest = tenantManifestSchema.parse(
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '../../../infra/tenants/pilot.json'), 'utf8'),
  ),
);

let app: App;
let db: Db;
let token = '';
let clientId = '';

type Sent = { headers?: Record<string, string>; body?: string };

const send = (method: string, url: string, { headers = {}, body }: Sent = {}) =>
  app.request(url, {
    method,
    headers: { authorization: `Bearer ${token}`, ...headers },
    ...(body === undefined ? {} : { body }),
  });

const expectProblem = async (res: Response, status: number, code: string) => {
  expect(res.status).toBe(status);
  expect(res.headers.get('content-type')).toBe('application/problem+json');
  const problem = (await res.json()) as Record<string, unknown>;
  expect(problem).toMatchObject({ status, code, requestId: res.headers.get('x-request-id') });
  return problem;
};

const rowsOf = async (
  table: typeof s.vitals | typeof s.coachNotes | typeof s.clientGoals | typeof s.clients,
) => (await db.select({ n: count() }).from(table))[0]?.n;

beforeAll(async () => {
  resetManifestCache();
  resetRegistryCache();
  resetPrincipalCache();
  const pglite = drizzle(new PGlite(), { schema: s });
  await migrate(pglite, {
    migrationsFolder: path.resolve(import.meta.dirname, '../../../packages/db/migrations'),
  });
  db = pglite as unknown as Db;
  const seeded = await seed(db, {
    coachPasswordHash: await hashPassword(PASSWORD),
    tenantManifest: manifest as unknown as Record<string, unknown>,
    tenantSlug: manifest.slug,
  });
  clientId = seeded.demoClientId;
  app = buildApp({ db, manifest, env: { JWT_ACCESS_SECRET: JWT_SECRET, AI_MODE: 'fallback' } });
  const res = await app.request('/v1/auth/login', {
    method: 'POST',
    headers: { ...JSON_TYPE, [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY },
    body: JSON.stringify({ email: 'coach@pilot.local', password: PASSWORD }),
  });
  token = ((await res.json()) as { accessToken: string }).accessToken;
});

describe('a write without a body', () => {
  const removeOption = { op: 'remove-option', mealIndex: 0, option: 2 };

  it('does not publish a plan nobody said they reviewed', async () => {
    const made = await send('POST', `/v1/clients/${clientId}/meal-plans/generate`, {
      headers: JSON_TYPE,
      body: '{}',
    });
    expect(made.status).toBe(200);
    const { plan } = (await made.json()) as { plan: { id: string } };

    await expectProblem(
      await send('POST', `/v1/meal-plans/${plan.id}/publish`),
      422,
      'VALIDATION_FAILED',
    );
    const [stored] = await db
      .select({ status: s.mealPlans.status })
      .from(s.mealPlans)
      .where(eq(s.mealPlans.id, plan.id));
    expect(stored?.status).toBe('DRAFT');
  });

  it.each([
    ['no body', undefined],
    ['no changes', '{"ops":[]}'],
    ['a change without its food', '{"ops":[{"op":"remove"}]}'],
    ['more than 50 changes', JSON.stringify({ ops: Array(51).fill(removeOption) })],
    ['a shown food without its amount', JSON.stringify({ ops: [removeOption], shown: [{}] })],
  ])('does not check a plan with %s', async (_name, body) => {
    await expectProblem(
      await send('POST', `/v1/meal-plans/${newId()}/check`, {
        ...(body === undefined ? {} : { headers: JSON_TYPE, body }),
      }),
      422,
      'VALIDATION_FAILED',
    );
  });

  it('marks the body of every write in the contract as required, except the reason to apply a check-in', () => {
    const { paths = {} } = app.getOpenAPI31Document({
      openapi: '3.1.0',
      info: { title: 'GymOS Pilot API', version: '1.0.0' },
    });
    const optional = Object.entries(paths).flatMap(([route, item]) =>
      (['post', 'put', 'patch', 'delete'] as const).flatMap((method) => {
        const body = item[method]?.requestBody;
        return body === undefined || ('required' in body && body.required)
          ? []
          : [`${method} ${route}`];
      }),
    );
    expect(optional).toEqual(['post /v1/check-ins/{id}/apply']);
  });

  it.each([
    ['POST', 'vitals', () => rowsOf(s.vitals)],
    ['POST', 'notes', () => rowsOf(s.coachNotes)],
    ['POST', 'goals', () => rowsOf(s.clientGoals)],
  ] as const)('%s %s answers 422 and stores nothing', async (method, route, stored) => {
    const before = await stored();
    await expectProblem(
      await send(method, `/v1/clients/${clientId}/${route}`),
      422,
      'VALIDATION_FAILED',
    );
    expect(await stored()).toBe(before);
  });

  it.each(['{}', '{"recordedAt":"2026-12-01T08:00:00Z"}'])(
    'refuses vitals without a reading or a note: %s',
    async (body) => {
      const before = await rowsOf(s.vitals);
      await expectProblem(
        await send('POST', `/v1/clients/${clientId}/vitals`, { headers: JSON_TYPE, body }),
        422,
        'VALIDATION_FAILED',
      );
      expect(await rowsOf(s.vitals)).toBe(before);
    },
  );
});

describe('the reason for an override', () => {
  type Override = { reason: string };
  const plan = `/v1/meal-plans/${newId()}`;
  const routes: [string, string, string, (override: Override) => object][] = [
    [
      'a new plan',
      'POST',
      `/v1/clients/${newId()}/meal-plans/generate`,
      (override) => ({ override }),
    ],
    ['new meals', 'POST', `${plan}/regenerate`, (override) => ({ generationId: null, override })],
    ['a new draft', 'POST', `${plan}/draft`, (override) => ({ override })],
    ['a snack', 'POST', `${plan}/snacks`, (override) => ({ mealCount: 3, shown: [], override })],
    ['one new meal', 'POST', `${plan}/days/1/meals/0/regenerate`, (override) => ({ override })],
    [
      'a new option',
      'PATCH',
      plan,
      (override) => ({ ops: [{ op: 'add-option', mealIndex: 0, override }] }),
    ],
    ['a check-in', 'POST', `/v1/check-ins/${newId()}/apply`, (override) => ({ override })],
  ];

  it.each(routes)(
    'needs 5 to 500 characters without the spaces around it, for %s',
    async (_what, method, url, body) => {
      const sent = (reason: string) =>
        send(method, url, { headers: JSON_TYPE, body: JSON.stringify(body({ reason })) });
      for (const reason of [' '.repeat(5), '  ok  '])
        await expectProblem(await sent(reason), 422, 'VALIDATION_FAILED');
      for (const reason of ['Fine.', ` ${'x'.repeat(500)} `])
        expect((await sent(reason)).status).toBe(404);
    },
  );
});

describe('a body the API cannot read', () => {
  it('answers 400 for malformed JSON', async () => {
    await expectProblem(
      await send('POST', `/v1/clients/${clientId}/notes`, { headers: JSON_TYPE, body: '{"body":' }),
      400,
      'MALFORMED_BODY',
    );
  });

  it.each(['application/x-www-form-urlencoded', 'text/plain'])(
    'answers 415 for %s',
    async (type) => {
      await expectProblem(
        await send('POST', `/v1/clients/${clientId}/notes`, {
          headers: { 'content-type': type },
          body: 'body=hello',
        }),
        415,
        'UNSUPPORTED_MEDIA_TYPE',
      );
    },
  );
});

describe('a null character', () => {
  it('is refused in a body, and the problem names the field', async () => {
    const before = await rowsOf(s.clients);
    const problem = await expectProblem(
      await send('POST', '/v1/clients', {
        headers: JSON_TYPE,
        body: JSON.stringify({ name: 'Sa\u0000ra', sex: 'F' }),
      }),
      422,
      'VALIDATION_FAILED',
    );
    expect(problem.errors).toEqual([expect.objectContaining({ pointer: '#/name' })]);
    expect(await rowsOf(s.clients)).toBe(before);
  });

  it.each(['/v1/clients?q=a%00b', '/v1/config/public?slug=a%00b', '/v1/foods?q=a%00b'])(
    'is refused in a search: %s',
    async (url) => {
      await expectProblem(await send('GET', url), 422, 'VALIDATION_FAILED');
    },
  );

  it('is refused on the password change route', async () => {
    const problem = await expectProblem(
      await send('POST', '/v1/auth/password/change', {
        headers: JSON_TYPE,
        body: JSON.stringify({ currentPassword: 'old\u0000', newPassword: 'a-new-long-password' }),
      }),
      422,
      'VALIDATION_FAILED',
    );
    expect(problem.errors).toEqual([expect.objectContaining({ pointer: '#/currentPassword' })]);
  });

  it('is refused before sign-in too', async () => {
    await expectProblem(
      await app.request('/v1/auth/signup/coach/start', {
        method: 'POST',
        headers: JSON_TYPE,
        body: JSON.stringify({
          name: 'Sa\u0000ra',
          email: 'sara@example.com',
          phone: '+923001234567',
          password: 'a-long-enough-password',
        }),
      }),
      422,
      'VALIDATION_FAILED',
    );
  });

  it.each([
    ['a route that needs sign-in', '/v1/clients', 400_000],
    ['a public route', '/v1/auth/login', 8_000],
  ])(
    'is found deep in a body, and the problem names a short path: %s',
    async (_label, url, depth) => {
      const body = `{"extra":${'['.repeat(depth)}"\\u0000"${']'.repeat(depth)}}`;
      const startedAt = performance.now();
      const problem = await expectProblem(
        await send('POST', url, { headers: JSON_TYPE, body }),
        422,
        'VALIDATION_FAILED',
      );
      expect(performance.now() - startedAt).toBeLessThan(2000);
      expect(JSON.stringify(problem).length).toBeLessThan(2000);
      expect(problem.errors).toEqual([
        expect.objectContaining({ pointer: expect.stringMatching(/^#\/extra(\/0)+$/) as string }),
      ]);
    },
  );

  it('is named by the field above it when its own name is very long', async () => {
    const body = JSON.stringify({ extra: { ['a'.repeat(100_000)]: '\u0000' } });
    const problem = await expectProblem(
      await send('POST', '/v1/clients', { headers: JSON_TYPE, body }),
      422,
      'VALIDATION_FAILED',
    );
    expect(problem.errors).toEqual([expect.objectContaining({ pointer: '#/extra' })]);
  });

  it('is not looked for before sign-in on a route that needs it', async () => {
    const pull = vi.fn((controller: ReadableStreamDefaultController<Uint8Array>) => {
      controller.enqueue(new TextEncoder().encode('{"name":"\\u0000"}'));
      controller.close();
    });
    const init = {
      method: 'POST',
      headers: JSON_TYPE,
      body: new ReadableStream({ pull }, { highWaterMark: 0 }),
      duplex: 'half',
    };
    const res = await app.request('/v1/clients', init);
    await expectProblem(res, 401, 'AUTH_REQUIRED');
    expect(pull).not.toHaveBeenCalled();
  });

  it('leaves the written-out escape alone', async () => {
    const res = await send('POST', `/v1/clients/${clientId}/notes`, {
      headers: JSON_TYPE,
      body: JSON.stringify({ body: '<p>a \\u0000 b</p>' }),
    });
    expect(res.status).toBe(200);
  });
});

describe('a refresh token that is not text', () => {
  it.each(['refresh', 'logout'])('answers 422 on %s', async (route) => {
    await expectProblem(
      await app.request(`/v1/auth/${route}`, {
        method: 'POST',
        headers: JSON_TYPE,
        body: '{"refreshToken":123}',
      }),
      422,
      'VALIDATION_FAILED',
    );
  });

  it('still answers 401 for text that is no token, so the app signs out', async () => {
    await expectProblem(
      await app.request('/v1/auth/refresh', {
        method: 'POST',
        headers: JSON_TYPE,
        body: '{"refreshToken":"old"}',
      }),
      401,
      'AUTH_REQUIRED',
    );
  });
});

describe('an unknown route', () => {
  it.each(['/nope', '/v1/nope'])('answers a 404 problem: %s', async (url) => {
    await expectProblem(await send('GET', url), 404, 'NOT_FOUND');
  });

  it('answers a 404 problem under a known client', async () => {
    await expectProblem(await send('GET', `/v1/clients/${newId()}/nope`), 404, 'NOT_FOUND');
  });
});
