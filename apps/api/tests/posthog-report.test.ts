import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { PGlite } from '@electric-sql/pglite';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { TOKEN_TRANSPORT_BODY, TOKEN_TRANSPORT_HEADER } from '@gymos/core';
import type * as Core from '@gymos/core';
import { schema as s, seed, type Db } from '@gymos/db';
import { hashPassword } from '@gymos/modules/identity';
import {
  resetManifestCache,
  resetRegistryCache,
  tenantManifestSchema,
} from '@gymos/modules/tenancy';
import { buildApp, type App } from '../src/app';
import { createReporting } from '../src/report-error';

const { pending, runNightly, cleaning } = vi.hoisted(() => ({
  pending: [] as Promise<unknown>[],
  runNightly: vi.fn(),
  cleaning: { fails: false },
}));
vi.mock('@vercel/functions', () => ({
  waitUntil: (promise: Promise<unknown>) => {
    pending.push(promise);
  },
}));
vi.mock('@gymos/modules/maintenance', () => ({ runNightly }));
vi.mock('@gymos/core', async (importOriginal) => {
  const core = await importOriginal<typeof Core>();
  return {
    ...core,
    cleanException: (...args: Parameters<typeof core.cleanException>) => {
      if (cleaning.fails) throw new TypeError('cannot clean');
      return core.cleanException(...args);
    },
  };
});

const PASSWORD = randomUUID();
const PROJECT_TOKEN = 'phc_made_up_project_token';
const CRON_SECRET = 'cron-secret-at-least-16-chars';
const JSON_TYPE = { 'content-type': 'application/json' };
const NAME = 'Zubaida Testwala';
const EMAIL = 'zubaida@example.com';
const PHONE = '+92 300 0000000';
const HEALTH = 'type 2 diabetes';
const BODY_ONLY = 'body-only-made-up-words';
const COOKIE = 'made-up-cookie-value';
const PLANTED = [NAME, 'Zubaida', EMAIL, PHONE, HEALTH, BODY_ONLY, COOKIE, PASSWORD];

const manifest = tenantManifestSchema.parse(
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '../../../infra/tenants/pilot.json'), 'utf8'),
  ),
);
const env = {
  JWT_ACCESS_SECRET: 'a-test-jwt-access-secret-that-is-long-enough',
  AI_MODE: 'fallback' as const,
  CRON_SECRET,
  TENANT_TIMEZONE: 'Asia/Karachi',
};

const wire = vi.fn<(url: string, init: { body: Blob }) => Promise<Response>>();
const accepted = () => Promise.resolve(new Response(JSON.stringify({ results: {} })));

let app: App;
let db: Db;
let token = '';
let clientId = '';

const appWith = (projectToken: string | undefined) =>
  buildApp({ db, manifest, env, reportError: createReporting(projectToken).reportError });

const sentText = async (): Promise<string> => {
  await Promise.all(pending);
  const bodies = await Promise.all(
    wire.mock.calls.map(async ([, init]) => {
      const bytes = Buffer.from(await new Response(init.body).arrayBuffer());
      return (bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes) : bytes).toString('utf8');
    }),
  );
  return bodies.join('\n');
};

type Sent = { event: string; options?: unknown; properties: Record<string, unknown> };

const sentEvents = async (): Promise<Sent[]> => {
  const text = await sentText();
  return text === ''
    ? []
    : text.split('\n').flatMap((body) => (JSON.parse(body) as { batch: Sent[] }).batch);
};

const expectNoPlantedValue = (text: string) => {
  for (const value of [...PLANTED, token, clientId]) expect(text).not.toContain(value);
};

const lines = () =>
  vi
    .mocked(console.error)
    .mock.calls.map(([line]) => JSON.parse(String(line)) as { event: string; errors: unknown });

const edit = (on: App, id: string = clientId, headers: Record<string, string> = {}) =>
  on.request(`/v1/clients/${id}`, {
    method: 'PATCH',
    headers: {
      ...JSON_TYPE,
      authorization: `Bearer ${token}`,
      cookie: `gymos_extra=${COOKIE}`,
      'idempotency-key': randomUUID(),
      ...headers,
    },
    body: JSON.stringify({ name: NAME, sex: 'F', email: EMAIL, phone: PHONE, note: BODY_ONLY }),
  });

beforeAll(async () => {
  resetManifestCache();
  resetRegistryCache();
  const pglite = drizzle(new PGlite(), { schema: s });
  await migrate(pglite, {
    migrationsFolder: path.resolve(import.meta.dirname, '../../../packages/db/migrations'),
  });
  db = pglite as unknown as Db;
  await seed(db, {
    coachPasswordHash: await hashPassword(PASSWORD),
    tenantManifest: manifest as unknown as Record<string, unknown>,
    tenantSlug: manifest.slug,
  });
  app = appWith(PROJECT_TOKEN);
  const login = await app.request('/v1/auth/login', {
    method: 'POST',
    headers: { ...JSON_TYPE, [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY },
    body: JSON.stringify({ email: 'coach@pilot.local', password: PASSWORD }),
  });
  token = ((await login.json()) as { accessToken: string }).accessToken;
  const created = await app.request('/v1/clients', {
    method: 'POST',
    headers: { ...JSON_TYPE, authorization: `Bearer ${token}`, 'idempotency-key': randomUUID() },
    body: JSON.stringify({ name: NAME, sex: 'F' }),
  });
  clientId = ((await created.json()) as { id: string }).id;
  await db.execute(
    sql.raw(`
      create function refuse_client() returns trigger language plpgsql as
      $$ begin raise exception E'refused % ${HEALTH}\\n    at Zubaida (${EMAIL}:1:1)', new.name using detail = new.email; end $$
    `),
  );
  await db.execute(
    sql`create trigger refuse before update on clients for each row execute function refuse_client()`,
  );
});

beforeEach(() => {
  pending.length = 0;
  cleaning.fails = false;
  wire.mockReset().mockImplementation(accepted);
  vi.stubGlobal('fetch', wire);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('what leaves the server', () => {
  it('is one cleaned error with its context, and no value from the request or database', async () => {
    const res = await edit(app);
    expect(res.status).toBe(500);
    const [event, ...more] = await sentEvents();
    expect(more).toEqual([]);
    expect(wire.mock.calls[0]?.[0]).toMatch(/^https:\/\/eu\.i\.posthog\.com\//);
    expect(event?.event).toBe('$exception');
    expect(event?.options).toEqual({ process_person_profile: false });
    expect(event?.properties).toMatchObject({
      source: 'request',
      method: 'PATCH',
      route: '/v1/clients/:clientId',
      status: 500,
      request_id: res.headers.get('x-request-id'),
      error_code: 'P0001',
      routine: 'exec_stmt_raise',
      $geoip_disable: true,
    });
    const types = (event?.properties.$exception_list as { type: string; value: string }[]).map(
      ({ type, value }) => [type, value],
    );
    expect(types[0]).toEqual(['DrizzleQueryError', 'DrizzleQueryError']);
    const text = await sentText();
    expectNoPlantedValue(text);
    expect(text).not.toContain('update "clients"');
    expect(text).not.toContain('refused');
  });

  it.each([
    ['a parse error', () => new SyntaxError(`Unexpected token in "${NAME} ${HEALTH}"`)],
    [
      'an address error',
      () => Object.assign(new TypeError('Invalid URL'), { input: `${EMAIL} ${NAME}` }),
    ],
    ['a thrown text', () => `${NAME} ${PHONE}`],
    [
      'what it carries',
      () =>
        Object.assign(new Error('start', { cause: `${NAME} ${HEALTH}` }), {
          request: { body: BODY_ONLY, headers: { cookie: COOKIE } },
        }),
    ],
    ['its own name', () => Object.assign(new Error('start'), { name: NAME })],
  ])('holds no planted value from %s', async (_, make) => {
    createReporting(PROJECT_TOKEN).reportError(make(), {
      source: 'start',
      note: BODY_ONLY,
      settings: [EMAIL],
    });
    const text = await sentText();
    expect(wire).toHaveBeenCalledTimes(1);
    expectNoPlantedValue(text);
  });

  it('is nothing for a request the caller got wrong', async () => {
    const missing = await app.request('/v1/nothing-here', {
      headers: { authorization: `Bearer ${token}` },
    });
    const invalid = await edit(app, 'not-an-id');
    const unknown = await edit(app, randomUUID());
    expect([missing.status, invalid.status, unknown.status]).toEqual([404, 422, 404]);
    expect(pending).toEqual([]);
    expect(wire).not.toHaveBeenCalled();
  });

  it('is nothing when the cleaning fails', async () => {
    cleaning.fails = true;
    expect((await edit(app)).status).toBe(500);
    await Promise.all(pending);
    expect(wire).not.toHaveBeenCalled();
  });
});

const addNote = (headers: Record<string, string> = {}, body = `<p>${NAME} ${HEALTH}</p>`) =>
  appWith(PROJECT_TOKEN).request(`/v1/clients/${clientId}/notes`, {
    method: 'POST',
    headers: {
      ...JSON_TYPE,
      authorization: `Bearer ${token}`,
      'idempotency-key': randomUUID(),
      ...headers,
    },
    body: JSON.stringify({ body }),
  });

describe('a save whose answer was not stored', () => {
  beforeEach(async () => {
    await db.execute(
      sql.raw(`
        create function refuse_answer() returns trigger language plpgsql as
        $$ begin raise exception 'refused %', new.response_body; end $$
      `),
    );
    await db.execute(
      sql`create trigger refuse before update on idempotency_keys for each row when (new.response_status is not null) execute function refuse_answer()`,
    );
  });
  afterEach(async () => {
    await db.execute(sql`drop function refuse_answer cascade`);
  });

  it('sends one cleaned report, and the save still succeeds', async () => {
    const res = await addNote();
    expect(res.status).toBe(200);
    const events = await sentEvents();
    expect(events.map(({ properties }) => properties)).toMatchObject([
      {
        source: 'request',
        method: 'POST',
        route: '/v1/clients/:clientId/notes',
        request_id: res.headers.get('x-request-id'),
        error_code: 'P0001',
      },
    ]);
    expect(lines().map(({ event }) => event)).toEqual(['api_error']);
    expectNoPlantedValue(await sentText());
  });

  it('names the request id only when the API made it', async () => {
    const chosen = randomUUID();
    expect((await addNote({ 'x-request-id': chosen })).status).toBe(200);
    expect(await sentEvents()).toHaveLength(1);
    expect(await sentText()).not.toContain(chosen);
  });

  it('logs a save that was refused', async () => {
    const res = await addNote({}, '<a href="javascript:void(0)">x</a>');
    expect(res.status).toBe(422);
    expect(await sentEvents()).toEqual([]);
    expect(lines()).toMatchObject([
      { event: 'api_error', note: 'idempotency: the answer was not stored' },
    ]);
  });
});

describe('a database that fails during a save and stays down', () => {
  beforeEach(async () => {
    await db.execute(
      sql.raw(`
        create function refuse_all() returns trigger language plpgsql as
        $$ begin raise exception 'refused'; end $$
      `),
    );
    await db.execute(
      sql`create trigger refuse_note before insert on coach_notes for each row execute function refuse_all()`,
    );
    await db.execute(
      sql`create trigger refuse_release before delete on idempotency_keys for each row execute function refuse_all()`,
    );
  });
  afterEach(async () => {
    await db.execute(sql`drop function refuse_all cascade`);
  });

  it('sends one report, with a log line for each failure', async () => {
    expect((await addNote()).status).toBe(500);
    const events = await sentEvents();
    expect(events.map(({ properties }) => [properties.route, properties.status])).toEqual([
      ['/v1/clients/:clientId/notes', 500],
    ]);
    expect(lines()).toMatchObject([
      { event: 'api_error', note: 'idempotency: the claim was not released' },
      { event: 'api_error', status: 500 },
    ]);
  });
});

describe('a renewal that fails', () => {
  it('sends one cleaned report', async () => {
    const [config] = await db.select().from(s.tenantConfigs);
    if (config === undefined) throw new Error('no settings were seeded');
    const on = appWith(PROJECT_TOKEN);
    const login = await on.request('/v1/auth/login', {
      method: 'POST',
      headers: { ...JSON_TYPE, [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY },
      body: JSON.stringify({ email: 'coach@pilot.local', password: PASSWORD }),
    });
    const { refreshToken } = (await login.json()) as { refreshToken: string };
    await db.update(s.tenantConfigs).set({ manifest: { [NAME]: HEALTH } });
    resetRegistryCache();
    try {
      const res = await on.request('/v1/auth/refresh', {
        method: 'POST',
        headers: { ...JSON_TYPE, [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY },
        body: JSON.stringify({ refreshToken }),
      });
      expect(res.status).toBe(500);
    } finally {
      await db.update(s.tenantConfigs).set({ manifest: config.manifest });
    }
    const events = await sentEvents();
    expect(events.map(({ properties }) => [properties.route, properties.status])).toEqual([
      ['/v1/auth/refresh', 500],
    ]);
    const text = await sentText();
    expectNoPlantedValue(text);
    expect(text).toContain('InvalidTenantConfigError');
    expect(text).not.toContain(refreshToken);
    expect(text).not.toContain(config.orgId);
  });
});

describe('the request id', () => {
  it('is sent only when the API made it', async () => {
    const chosen = randomUUID();
    const res = await edit(app, clientId, { 'x-request-id': chosen });
    expect(res.headers.get('x-request-id')).toBe(chosen);
    const [event] = await sentEvents();
    expect(event?.properties.request_id).toBeUndefined();
    expect(await sentText()).not.toContain(chosen);
    expect(lines()).toMatchObject([{ event: 'api_error', requestId: chosen }]);
  });

  it('is not sent when a report does not say who made it', async () => {
    createReporting(PROJECT_TOKEN).reportError(new TypeError('boom'), {
      source: 'request',
      requestId: randomUUID(),
    });
    const events = await sentEvents();
    expect(events.map(({ properties }) => properties.request_id)).toEqual([undefined]);
  });
});

describe('the limit on reports', () => {
  it('limits each kind of error on its own, and lets more through later', async () => {
    const clock = vi.spyOn(Date, 'now').mockReturnValue(1_000_000);
    const report = createReporting(PROJECT_TOKEN).reportError;
    const times = (count: number, make: () => Error) => {
      for (let i = 0; i < count; i += 1) report(make(), { source: 'request' });
      return pending.length;
    };
    const coded = (code: string) => () =>
      new TypeError('outer', { cause: Object.assign(new Error('inner'), { code }) });
    expect(times(25, coded('57014'))).toBe(10);
    expect(times(1, coded('42P01'))).toBe(11);
    expect(times(1, () => new RangeError('boom'))).toBe(12);
    clock.mockReturnValue(1_009_999);
    expect(times(1, coded('57014'))).toBe(12);
    clock.mockReturnValue(1_020_000);
    expect(times(5, coded('57014'))).toBe(14);
    expect(lines().filter(({ event }) => event === 'api_error')).toHaveLength(33);
    await Promise.all(pending);
  });
});

describe('a failed job or start', () => {
  it('sends one report for a failed nightly job', async () => {
    runNightly.mockResolvedValue([
      { job: 'checkins-roll', ok: false, error: new TypeError(NAME) },
      { job: 'cleanup', ok: true },
    ]);
    const res = await app.request('/internal/cron/nightly', {
      headers: { authorization: `Bearer ${CRON_SECRET}` },
    });
    expect(res.status).toBe(500);
    const events = await sentEvents();
    expect(events.map(({ properties }) => [properties.source, properties.job])).toEqual([
      ['cron', 'checkins-roll'],
    ]);
    expect(events[0]?.properties.request_id).toBe(res.headers.get('x-request-id'));
    expectNoPlantedValue(await sentText());
  });

  it('keeps the caller\u2019s own request id out of a failed job\u2019s report', async () => {
    runNightly.mockResolvedValue([{ job: 'checkins-roll', ok: false, error: new TypeError(NAME) }]);
    const chosen = randomUUID();
    const res = await app.request('/internal/cron/nightly', {
      headers: { authorization: `Bearer ${CRON_SECRET}`, 'x-request-id': chosen },
    });
    expect(res.headers.get('x-request-id')).toBe(chosen);
    const [event] = await sentEvents();
    expect(event?.properties.job).toBe('checkins-roll');
    expect(await sentText()).not.toContain(chosen);
  });

  it('sends one report for a failed start, from the token in the environment', async () => {
    vi.stubEnv('POSTHOG_PROJECT_TOKEN', PROJECT_TOKEN);
    vi.resetModules();
    const { reportError } = await import('../src/report-error');
    reportError(new TypeError(NAME), { source: 'start', status: 500 });
    const events = await sentEvents();
    expect(events.map(({ properties }) => properties.source)).toEqual(['start']);
  });
});

describe('when PostHog does not take the report', () => {
  it('answers the same and says once that the report failed', async () => {
    wire.mockRejectedValue(new TypeError(`${NAME} unreachable`));
    const res = await edit(app);
    expect(res.status).toBe(500);
    await Promise.all(pending);
    const failed = lines().filter(({ event }) => event === 'error_report_failed');
    expect(failed).toHaveLength(1);
    expectNoPlantedValue(JSON.stringify(failed));
  });

  it('answers without waiting for it', async () => {
    wire.mockImplementation(() => new Promise<Response>(() => undefined));
    const started = performance.now();
    const res = await edit(app);
    expect(res.status).toBe(500);
    expect(performance.now() - started).toBeLessThan(500);
    await vi.waitFor(() => expect(wire).toHaveBeenCalled());
  });
});

describe('without a project token', () => {
  it.each([undefined, '', '   '])('sends nothing and still logs, for %j', async (projectToken) => {
    const res = await edit(appWith(projectToken));
    expect(res.status).toBe(500);
    expect(pending).toEqual([]);
    expect(wire).not.toHaveBeenCalled();
    expect(lines().map(({ event }) => event)).toEqual(['api_error']);
  });
});
