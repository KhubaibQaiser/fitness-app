import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { TOKEN_TRANSPORT_BODY, TOKEN_TRANSPORT_HEADER } from '@gymos/core';
import { schema as s, seed, type Db, type SeedResult } from '@gymos/db';
import { hashPassword, resetPrincipalCache } from '@gymos/modules/identity';
import {
  resetManifestCache,
  resetRegistryCache,
  tenantManifestSchema,
  upsertTenantConfig,
} from '@gymos/modules/tenancy';
import { functionConfig } from '../scripts/vercel-output.mjs';
import { buildApp, type App } from '../src/app';

const PASSWORD = randomUUID();
const SIGNATURE =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

const manifest = tenantManifestSchema.parse(
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '../../../infra/tenants/pilot.json'), 'utf8'),
  ),
);

let app: App;
let db: Db;
let seeded: SeedResult;
let coachA = '';
let coachB = '';

const addCoach = async (email: string) => {
  const [user] = await db
    .insert(s.users)
    .values({ email, name: email, passwordHash: await hashPassword(PASSWORD) })
    .returning();
  const [outlet] = await db.select().from(s.outlets).where(eq(s.outlets.id, seeded.outletId));
  if (!user || !outlet) throw new Error('coach setup failed');
  await db
    .insert(s.memberships)
    .values({ userId: user.id, role: 'COACH', orgId: outlet.orgId, outletId: outlet.id });
  await db.insert(s.coaches).values({ userId: user.id });
  const res = await app.request('/v1/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  expect(res.status).toBe(200);
  return ((await res.json()) as { accessToken: string }).accessToken;
};

beforeAll(async () => {
  resetManifestCache();
  resetRegistryCache();
  resetPrincipalCache();
  const pglite = drizzle(new PGlite(), { schema: s });
  await migrate(pglite, {
    migrationsFolder: path.resolve(import.meta.dirname, '../../../packages/db/migrations'),
  });
  db = pglite as unknown as Db;
  seeded = await seed(db, {
    coachPasswordHash: await hashPassword(PASSWORD),
    tenantManifest: manifest as unknown as Record<string, unknown>,
    tenantSlug: manifest.slug,
  });
  app = buildApp({ db, manifest, env: { JWT_ACCESS_SECRET: randomUUID(), AI_MODE: 'fallback' } });
  coachA = await addCoach('coach-a@pilot.local');
  coachB = await addCoach('coach-b@pilot.local');
}, 60_000);

afterEach(async () => {
  vi.restoreAllMocks();
  await db.execute(sql.raw('drop function if exists refuse_write cascade'));
});

type Sent = { method: string; url: string; body?: unknown };

const send = (request: Sent, key?: string, token = coachA) =>
  app.request(request.url, {
    method: request.method,
    headers: {
      authorization: `Bearer ${token}`,
      ...(request.body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(key === undefined ? {} : { 'idempotency-key': key }),
    },
    ...(request.body === undefined ? {} : { body: JSON.stringify(request.body) }),
  });

const made = async <T>(request: Sent): Promise<T> => {
  const res = await send(request);
  if (!res.ok) throw new Error(`${request.url}: ${res.status} ${await res.text()}`);
  return (await res.json()) as T;
};

const onboard = (name: string): Sent => ({
  method: 'POST',
  url: '/v1/clients/onboard',
  body: {
    client: {
      name,
      sex: 'F',
      dob: '1994-05-01',
      heightCm: 165,
      activityLevel: 1.375,
      intake: { signaturePngBase64: SIGNATURE, signedAt: '2026-11-30T09:00:00.000Z' },
    },
    vitals: { weightKg: 70 },
    goal: { preset: 'LOSE', rate: 'STANDARD', startWeightKg: 70, targetWeightKg: 64 },
  },
});

const newClient = async () =>
  (await made<{ client: { id: string } }>(onboard(`Client ${randomUUID()}`))).client.id;

type Plan = {
  plan: { id: string; clientId: string; generationId: string };
  items: { id: string; foodId: string; portionGrams: number; day: number; mealIndex: number }[];
};

const newPlan = (clientId: string) =>
  made<Plan>({ method: 'POST', url: `/v1/clients/${clientId}/meal-plans/generate`, body: {} });

const vitals = (clientId: string, weightKg = 71): Sent => ({
  method: 'POST',
  url: `/v1/clients/${clientId}/vitals`,
  body: { weightKg },
});

const publish = (planId: string): Sent => ({
  method: 'POST',
  url: `/v1/meal-plans/${planId}/publish`,
  body: { reviewed: true, acknowledgeDrift: true },
});

const addFood = ({ plan, items }: Plan): Sent => ({
  method: 'PATCH',
  url: `/v1/meal-plans/${plan.id}`,
  body: {
    ops: [
      {
        op: 'add',
        day: 1,
        mealIndex: 0,
        mealSlot: 'breakfast',
        foodId: items[0]?.foodId,
        portionGrams: 50,
      },
    ],
  },
});

const goal = { rate: 'STANDARD', startWeightKg: 70, targetWeightKg: 65 };

const KEYED: Record<string, (clientId: string) => Promise<Sent> | Sent> = {
  'POST /v1/clients': () => ({
    method: 'POST',
    url: '/v1/clients',
    body: { name: `Made ${randomUUID()}`, sex: 'M' },
  }),
  'POST /v1/clients/onboard': () => onboard(`Onboarded ${randomUUID()}`),
  'POST /v1/intake-drafts': () => ({
    method: 'POST',
    url: '/v1/intake-drafts',
    body: { step: 1, data: { client: { name: 'Draft' } } },
  }),
  'POST /v1/clients/:clientId/notes': (clientId) => ({
    method: 'POST',
    url: `/v1/clients/${clientId}/notes`,
    body: { body: 'Slept badly' },
  }),
  'POST /v1/clients/:clientId/vitals': (clientId) => vitals(clientId),
  'PUT /v1/clients/:clientId/goal': (clientId) => ({
    method: 'PUT',
    url: `/v1/clients/${clientId}/goal`,
    body: { ...goal, preset: 'LOSE', activityLevel: 1.375 },
  }),
  'POST /v1/clients/:clientId/goals': (clientId) => ({
    method: 'POST',
    url: `/v1/clients/${clientId}/goals`,
    body: { ...goal, preset: 'LOSE' },
  }),
  'POST /v1/clients/:clientId/check-ins': (clientId) => ({
    method: 'POST',
    url: `/v1/clients/${clientId}/check-ins`,
    body: { vitals: { weightKg: 69.5 }, adherenceRating: 4 },
  }),
  'POST /v1/check-ins/:id/apply': async (clientId) => {
    const newTargets = { kcal: 1700, proteinG: 120, fatG: 55, carbsG: 180, fiberG: 25 };
    const [checkIn] = await db
      .update(s.checkIns)
      .set({ engineOutput: { type: 'ADJUST_TARGETS', newTargets } })
      .where(eq(s.checkIns.clientId, clientId))
      .returning();
    return { method: 'POST', url: `/v1/check-ins/${checkIn?.id}/apply` };
  },
  'POST /v1/clients/:clientId/meal-plans/generate': (clientId) => ({
    method: 'POST',
    url: `/v1/clients/${clientId}/meal-plans/generate`,
    body: {},
  }),
  'PATCH /v1/meal-plans/:id': async (clientId) => addFood(await newPlan(clientId)),
  'POST /v1/meal-plans/:id/days/:day/meals/:mealIndex/regenerate': async (clientId) => ({
    method: 'POST',
    url: `/v1/meal-plans/${(await newPlan(clientId)).plan.id}/days/1/meals/0/regenerate`,
    body: {},
  }),
  'POST /v1/meal-plans/:id/regenerate': async (clientId) => {
    const { plan } = await newPlan(clientId);
    return {
      method: 'POST',
      url: `/v1/meal-plans/${plan.id}/regenerate`,
      body: { generationId: plan.generationId },
    };
  },
  'POST /v1/meal-plans/:id/snacks': async (clientId) => {
    const { plan, items } = await newPlan(clientId);
    return {
      method: 'POST',
      url: `/v1/meal-plans/${plan.id}/snacks`,
      body: { mealCount: 4, shown: items },
    };
  },
  'POST /v1/meal-plans/:id/snacks/remove': async (clientId) => {
    const { plan, items } = await newPlan(clientId);
    return {
      method: 'POST',
      url: `/v1/meal-plans/${plan.id}/snacks/remove`,
      body: { mealCount: 4, mealIndex: 2, shown: items },
    };
  },
  'POST /v1/meal-plans/:id/draft': async (clientId) => {
    const { plan } = await newPlan(clientId);
    expect((await send(publish(plan.id), randomUUID())).status).toBe(200);
    return { method: 'POST', url: `/v1/meal-plans/${plan.id}/draft`, body: {} };
  },
  'POST /v1/meal-plans/:id/publish': async (clientId) => publish((await newPlan(clientId)).plan.id),
};

const SAME_VALUES = 'a repeat writes the same values';
const SIGN_IN = 'no signed-in coach, or its own limits';
const UNKEYED: Record<string, string> = {
  'PATCH /v1/me': SAME_VALUES,
  'PUT /v1/me/meal-instructions': SAME_VALUES,
  'PATCH /v1/clients/:clientId': SAME_VALUES,
  'PATCH /v1/goals/:id': SAME_VALUES,
  'PATCH /v1/check-ins/:id': SAME_VALUES,
  'PUT /v1/intake-drafts/:draftId': SAME_VALUES,
  'PUT /v1/clients/:clientId/dietary-profile':
    'a repeat writes the same values, or names an old version and is refused',
  'DELETE /v1/meal-plans/:id': 'a repeat finds it gone',
  'DELETE /v1/intake-drafts/:draftId': 'a repeat finds it gone',
  'POST /v1/clients/:clientId/signature': 'a repeat gets ALREADY_SIGNED',
  'POST /v1/notifications/:id/read': 'a repeat changes nothing',
  'POST /v1/notifications/read-all': 'a repeat changes nothing',
  'POST /v1/clients/:clientId/dietary-profile/preview': 'writes nothing',
  'POST /v1/meal-plans/:id/check': 'writes nothing',
  'POST /v1/auth/login': SIGN_IN,
  'POST /v1/auth/refresh': SIGN_IN,
  'POST /v1/auth/logout': SIGN_IN,
  'POST /v1/auth/logout-all': 'a repeat finds no session',
  'POST /v1/auth/signup/coach/start': SIGN_IN,
  'POST /v1/auth/signup/coach/confirm': SIGN_IN,
  'POST /v1/auth/signup/coach/resend': SIGN_IN,
  'POST /v1/auth/password/forgot': SIGN_IN,
  'POST /v1/auth/password/reset': SIGN_IN,
  'POST /v1/auth/password/change': SIGN_IN,
};

const rowOf = async (key: string) => {
  const rows = await db.select().from(s.idempotencyKeys).where(eq(s.idempotencyKeys.key, key));
  expect(rows.length).toBeLessThanOrEqual(1);
  return rows[0];
};

const vitalsOf = (clientId: string) => db.$count(s.vitals, eq(s.vitals.clientId, clientId));

const refuseWrites = async (event: string, table: string, when = 'true') => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  await db.execute(
    sql.raw(`create function refuse_write() returns trigger language plpgsql as
      $$ begin raise exception 'write refused'; end $$`),
  );
  await db.execute(
    sql.raw(`create trigger refuse_write before ${event} on ${table}
      for each row when (${when}) execute function refuse_write()`),
  );
};
const allowWrites = () => db.execute(sql.raw('drop function refuse_write cascade'));

const signal = () => {
  let fire: () => void = () => undefined;
  const fired = new Promise<void>((resolve) => {
    fire = resolve;
  });
  return { fired, fire: () => fire() };
};

const holdNextTransaction = () => {
  const started = signal();
  const gate = signal();
  const original = db.transaction.bind(db);
  const spy = vi.spyOn(db, 'transaction').mockImplementationOnce(async (run, config) => {
    started.fire();
    await gate.fired;
    return original(run, config);
  });
  return {
    started: started.fired,
    release: () => {
      gate.fire();
      spy.mockRestore();
    },
  };
};

const expectProblem = async (res: Response, status: number, code: string) => {
  expect(res.status).toBe(status);
  expect(res.headers.get('content-type')).toBe('application/problem+json');
  expect(res.headers.get('x-idempotent-replay')).toBeNull();
  expect(await res.json()).toMatchObject({ status, code });
};

describe('every write route', () => {
  it('is either safe to repeat with a key, or listed with the reason it takes none', () => {
    const writes = app.routes
      .filter(({ method }) => !['GET', 'ALL'].includes(method))
      .map(({ method, path: route }) => `${method} ${route}`);
    expect([...Object.keys(KEYED), ...Object.keys(UNKEYED)].sort()).toEqual(
      [...new Set(writes)].sort(),
    );
  });

  it('has a path of its own when it takes a key, because a key is compared by path and body', () => {
    const paths = Object.keys(KEYED).map((route) =>
      route.replace(/^\S+ /, '').replaceAll(/:\w+/g, ':'),
    );
    expect(paths.filter((route, i) => paths.indexOf(route) !== i)).toEqual([]);
  });

  it.each(Object.entries(KEYED))('%s runs once for one key', async (_route, make) => {
    const request = await make(await newClient());
    const key = randomUUID();
    const first = await send(request, key);
    expect([200, 201]).toContain(first.status);
    expect(first.headers.get('x-idempotent-replay')).toBeNull();

    const again = await send(request, key);
    expect(again.status).toBe(first.status);
    expect(again.headers.get('x-idempotent-replay')).toBe('true');
    expect(again.headers.get('cache-control')).toBe('private, no-store');
    expect(again.headers.get('content-type')).toBe('application/json');
    expect(await again.json()).toEqual(await first.json());
  });

  it.each(Object.entries(KEYED))(
    '%s stores its answer without copying it',
    async (_route, make) => {
      const request = await make(await newClient());
      const copy = vi.spyOn(Response.prototype, 'clone');
      const answer = await send(request, randomUUID());
      expect([200, 201]).toContain(answer.status);
      expect(copy).not.toHaveBeenCalled();
    },
  );

  it('stores a refusal without copying it, and repeats it word for word', async () => {
    const request = {
      method: 'POST',
      url: '/v1/clients',
      body: { name: 'Too Young', sex: 'F', dob: '2999-01-01', heightCm: 165, activityLevel: 1.55 },
    };
    const key = randomUUID();
    const copy = vi.spyOn(Response.prototype, 'clone');
    const first = await send(request, key);
    expect(first.status).toBe(422);
    expect(copy).not.toHaveBeenCalled();
    const again = await send(request, key);
    expect(again.status).toBe(422);
    expect(again.headers.get('x-idempotent-replay')).toBe('true');
    expect(again.headers.get('content-type')).toBe('application/problem+json');
    expect(await again.json()).toEqual(await first.json());
  });

  it.each(Object.entries(KEYED).filter(([route]) => route !== 'POST /v1/intake-drafts'))(
    '%s answers a repeat like any other request for its client',
    async (route, make) => {
      const existing = await newClient();
      const request = await make(existing);
      const key = randomUUID();
      const first = await send(request, key);
      expect(first.status).toBe(200);
      const answer = (await first.json()) as { id: string; client?: { id: string } };
      const clientId = route === 'POST /v1/clients' ? answer.id : (answer.client?.id ?? existing);
      await db.delete(s.coachAssignments).where(eq(s.coachAssignments.clientId, clientId));
      resetPrincipalCache();

      await expectProblem(await send(request, key), 404, 'NOT_FOUND');
    },
  );

  it('stores a weight for a chosen day once', async () => {
    const clientId = await newClient();
    const before = await vitalsOf(clientId);
    const request = { ...vitals(clientId), body: { weightKg: 71, recordedOn: '2026-12-01' } };
    const key = randomUUID();
    const first = await send(request, key);
    expect(first.status).toBe(200);

    const again = await send(request, key);
    expect(again.headers.get('x-idempotent-replay')).toBe('true');
    expect(await again.json()).toEqual(await first.json());
    expect(await vitalsOf(clientId)).toBe(before + 1);
  });
});

describe('a repeated idempotency key while the first request is still running', () => {
  it('makes one client, refuses the overlap, then replays the first answer', async () => {
    const name = 'Overlap Once';
    const key = randomUUID();
    const named = () => db.$count(s.clients, eq(s.clients.name, name));
    const hold = holdNextTransaction();

    const first = send(onboard(name), key);
    await hold.started;
    const overlap = await send(onboard(name), key);
    hold.release();
    const answer = await first;

    expect(answer.status).toBe(200);
    expect(await named()).toBe(1);
    expect(overlap.headers.get('retry-after')).toBe('2');
    await expectProblem(overlap, 409, 'IDEMPOTENCY_IN_PROGRESS');

    const replay = await send(onboard(name), key);
    expect(replay.status).toBe(200);
    expect(replay.headers.get('x-idempotent-replay')).toBe('true');
    expect(await replay.json()).toEqual(await answer.json());
    expect(await named()).toBe(1);
  });

  it.each(['POST /v1/clients', 'POST /v1/clients/onboard'])(
    '%s answers a repeat that arrived before the client was made',
    async (route) => {
      const request = await KEYED[route]?.('');
      if (request === undefined) throw new Error(`no request for ${route}`);
      const key = randomUUID();
      const reading = signal();
      const gate = signal();
      const body = JSON.stringify(request.body);
      const early = new Request(`http://localhost${request.url}`, {
        method: request.method,
        headers: {
          authorization: `Bearer ${coachA}`,
          'content-type': 'application/json',
          'content-length': String(Buffer.byteLength(body)),
          'idempotency-key': key,
        },
        body,
      });
      const copy = early.clone();
      vi.spyOn(early, 'clone').mockReturnValueOnce(copy);
      const read = copy.text.bind(copy);
      vi.spyOn(copy, 'text').mockImplementationOnce(async () => {
        reading.fire();
        await gate.fired;
        return read();
      });
      const repeat = app.request(early);
      await reading.fired;
      const first = await send(request, key);
      gate.fire();

      const answer = await repeat;
      expect(answer.status).toBe(200);
      expect(answer.headers.get('x-idempotent-replay')).toBe('true');
      expect(await answer.json()).toEqual(await first.json());
    },
  );

  it('saves nothing from the first when its claim ended and a repeat took over', async () => {
    const plan = await newPlan(await newClient());
    const items = () => db.$count(s.mealPlanItems, eq(s.mealPlanItems.planId, plan.plan.id));
    const before = await items();
    const key = randomUUID();
    const hold = holdNextTransaction();

    const first = send(addFood(plan), key);
    await hold.started;
    await db
      .update(s.idempotencyKeys)
      .set({ claimedUntil: sql`now()` })
      .where(eq(s.idempotencyKeys.key, key));
    const repeat = await send(addFood(plan), key);
    hold.release();

    expect(repeat.status).toBe(200);
    await expectProblem(await first, 409, 'IDEMPOTENCY_IN_PROGRESS');
    expect(await items()).toBe(before + 1);
    const replay = await send(addFood(plan), key);
    expect(replay.headers.get('x-idempotent-replay')).toBe('true');
    expect(await replay.json()).toEqual(await repeat.json());
  });
});

describe('what a request with a key gets', () => {
  it('stores no key for a request that names no client of the coach', async () => {
    const clientId = await newClient();
    const key = randomUUID();
    await expectProblem(await send(vitals(clientId), key, coachB), 404, 'NOT_FOUND');
    await expectProblem(await send(vitals(randomUUID()), key, coachB), 404, 'NOT_FOUND');
    expect(await rowOf(key)).toBeUndefined();
  });

  it('stores no key for an invalid body', async () => {
    const key = randomUUID();
    const sent = vitals(await newClient(), -1);
    await expectProblem(await send(sent, key), 422, 'VALIDATION_FAILED');
    expect(await rowOf(key)).toBeUndefined();
  });

  it('refuses a key over 255 characters', async () => {
    const clientId = await newClient();
    const before = await vitalsOf(clientId);
    await expectProblem(await send(vitals(clientId), 'k'.repeat(256)), 422, 'VALIDATION_FAILED');
    expect(await vitalsOf(clientId)).toBe(before);
    expect((await send(vitals(clientId), 'k'.repeat(255))).status).toBe(200);
  });

  it.each([
    ['another body', (id: string) => vitals(id, 72)],
    ['another path', async () => vitals(await newClient())],
  ])('refuses the same key with %s', async (_what, other) => {
    const clientId = await newClient();
    const key = randomUUID();
    expect((await send(vitals(clientId), key)).status).toBe(200);
    await expectProblem(await send(await other(clientId), key), 422, 'IDEMPOTENCY_CONFLICT');
  });

  it('runs again after a server error that saved nothing', async () => {
    const clientId = await newClient();
    const before = await vitalsOf(clientId);
    const key = randomUUID();
    await refuseWrites('insert', 'vitals');
    await expectProblem(await send(vitals(clientId), key), 500, 'INTERNAL');
    expect(await rowOf(key)).toBeUndefined();
    await allowWrites();
    const again = await send(vitals(clientId), key);
    expect(again.status).toBe(200);
    expect(again.headers.get('x-idempotent-replay')).toBeNull();
    expect(await vitalsOf(clientId)).toBe(before + 1);
  });

  it('waits up to 60 seconds for a server that died before saving, then runs', async () => {
    const clientId = await newClient();
    const key = randomUUID();
    expect((await send(vitals(clientId), key)).status).toBe(200);
    const row = eq(s.idempotencyKeys.key, key);
    await db
      .update(s.idempotencyKeys)
      .set({ savedAt: null, responseStatus: null, responseBody: null })
      .where(row);
    const [claim] = await db
      .select({
        seconds: sql<number>`extract(epoch from claimed_until - created_at)::int`,
        hours: sql<number>`extract(epoch from expires_at - created_at)::int / 3600`,
      })
      .from(s.idempotencyKeys)
      .where(row);
    expect(claim).toEqual({ seconds: functionConfig().maxDuration, hours: 24 });
    const before = await vitalsOf(clientId);
    await expectProblem(await send(vitals(clientId), key), 409, 'IDEMPOTENCY_IN_PROGRESS');
    expect(await vitalsOf(clientId)).toBe(before);

    await db
      .update(s.idempotencyKeys)
      .set({ claimedUntil: sql`now()` })
      .where(row);
    expect((await send(vitals(clientId), key)).status).toBe(200);
    expect(await vitalsOf(clientId)).toBe(before + 1);
  });

  it('sends a refusal again as it was', async () => {
    const sent = {
      method: 'POST',
      url: `/v1/clients/${await newClient()}/notes`,
      body: { body: '<a href="javascript:void(0)">x</a>' },
    };
    const key = randomUUID();
    const first = await send(sent, key);
    expect(first.status).toBe(422);
    const again = await send(sent, key);
    expect(again.status).toBe(422);
    expect(again.headers.get('x-idempotent-replay')).toBe('true');
    expect(again.headers.get('content-type')).toBe('application/problem+json');
    expect(await again.json()).toEqual(await first.json());
  });

  it.each([
    ['POST', (id: string) => vitals(id)],
    [
      'PUT',
      (id: string): Sent => ({
        method: 'PUT',
        url: `/v1/clients/${id}/goal`,
        body: { ...goal, preset: 'LOSE', activityLevel: 1.375 },
      }),
    ],
  ])('sends again a %s answer stored before this version', async (_method, make) => {
    const clientId = await newClient();
    const sent = make(clientId);
    const key = randomUUID();
    const [user] = await db.select().from(s.users).where(eq(s.users.email, 'coach-a@pilot.local'));
    const [outlet] = await db.select().from(s.outlets).where(eq(s.outlets.id, seeded.outletId));
    if (!user || !outlet) throw new Error('coach not found');
    await db.insert(s.idempotencyKeys).values({
      orgId: outlet.orgId,
      userId: user.id,
      key,
      requestHash: createHash('sha256')
        .update(`${sent.url}:${JSON.stringify(sent.body)}`)
        .digest('hex'),
      responseStatus: 200,
      responseBody: { stored: 'before' },
      expiresAt: sql`now() + interval '24 hours'`,
    });
    const before = await vitalsOf(clientId);

    const again = await send(sent, key);
    expect(again.status).toBe(200);
    expect(again.headers.get('x-idempotent-replay')).toBe('true');
    expect(await again.json()).toEqual({ stored: 'before' });
    expect(await vitalsOf(clientId)).toBe(before);
  });

  it('forgets a key after its 24 hours', async () => {
    const clientId = await newClient();
    const key = randomUUID();
    expect((await send(vitals(clientId), key)).status).toBe(200);
    await db
      .update(s.idempotencyKeys)
      .set({ expiresAt: sql`now()` })
      .where(eq(s.idempotencyKeys.key, key));
    const other = await send(vitals(clientId, 73), key);
    expect(other.status).toBe(200);
    expect(other.headers.get('x-idempotent-replay')).toBeNull();
  });
});

describe('a plan that was saved, but whose answer was not stored', () => {
  it.each([
    ['an edit', 'PATCH /v1/meal-plans/:id'],
    ['a new option', 'add-option'],
    ['one new meal', 'POST /v1/meal-plans/:id/days/:day/meals/:mealIndex/regenerate'],
    ['new meals', 'POST /v1/meal-plans/:id/regenerate'],
    ['a snack', 'POST /v1/meal-plans/:id/snacks'],
    ['a removed snack', 'POST /v1/meal-plans/:id/snacks/remove'],
    ['a new draft', 'POST /v1/meal-plans/:id/draft'],
    ['a publish', 'POST /v1/meal-plans/:id/publish'],
    ['a new plan', 'POST /v1/clients/:clientId/meal-plans/generate'],
  ])('answers %s, and tells a repeat it is saved', async (_what, route) => {
    const clientId = await newClient();
    const request =
      route === 'add-option'
        ? {
            method: 'PATCH',
            url: `/v1/meal-plans/${(await newPlan(clientId)).plan.id}`,
            body: { ops: [{ op: 'add-option', mealIndex: 0 }] },
          }
        : await KEYED[route]?.(clientId);
    if (request === undefined) throw new Error(`no request for ${route}`);
    const key = randomUUID();
    await refuseWrites('update', 'idempotency_keys', 'new.response_status is not null');
    const log = vi.mocked(console.error);
    const first = await send(request, key);
    expect(first.status).toBe(200);
    expect(log).toHaveBeenCalledOnce();
    expect(JSON.parse(String(log.mock.calls[0]?.[0]))).toMatchObject({
      event: 'api_error',
      requestId: first.headers.get('x-request-id'),
      note: 'idempotency: the answer was not stored',
    });
    await allowWrites();
    const generations = await db.$count(
      s.planGenerations,
      eq(s.planGenerations.clientId, clientId),
    );

    await expectProblem(await send(request, key), 409, 'ALREADY_SAVED');
    expect(await db.$count(s.planGenerations, eq(s.planGenerations.clientId, clientId))).toBe(
      generations,
    );
  });
});

const WRITTEN = [
  s.clients,
  s.intakeDrafts,
  s.coachNotes,
  s.vitals,
  s.clientGoals,
  s.checkIns,
  s.mealPlans,
  s.planGenerations,
  s.aiFeedbackEvents,
  s.auditLog,
];
const written = () => Promise.all(WRITTEN.map((table) => db.$count(table)));

describe('any other save that went through, but whose answer was not stored', () => {
  it.each([
    ['a client', 'POST /v1/clients'],
    ['an onboarded client', 'POST /v1/clients/onboard'],
    ['an unfinished client', 'POST /v1/intake-drafts'],
    ['a note', 'POST /v1/clients/:clientId/notes'],
    ['a weigh-in', 'POST /v1/clients/:clientId/vitals'],
    ['a goal', 'PUT /v1/clients/:clientId/goal'],
    ['a new goal', 'POST /v1/clients/:clientId/goals'],
    ['a check-in', 'POST /v1/clients/:clientId/check-ins'],
    ['an applied adjustment', 'POST /v1/check-ins/:id/apply'],
  ])('answers %s, and tells a repeat it is saved', async (_what, route) => {
    const request = await KEYED[route]?.(await newClient());
    if (request === undefined) throw new Error(`no request for ${route}`);
    const key = randomUUID();
    await refuseWrites('update', 'idempotency_keys', 'new.response_status is not null');
    const before = await written();
    expect((await send(request, key)).ok).toBe(true);
    await allowWrites();
    const after = await written();
    expect(after).not.toEqual(before);

    await expectProblem(await send(request, key), 409, 'ALREADY_SAVED');
    expect(await written()).toEqual(after);
  });

  it('keeps no client when "saved" could not be recorded', async () => {
    await refuseWrites('update', 'idempotency_keys', 'new.saved_at is not null');
    const before = await written();
    const res = await send(onboard(`Client ${randomUUID()}`), randomUUID());
    expect(res.status).toBe(500);
    expect(await written()).toEqual(before);
  });

  it.each([
    ['names the check-in', true],
    ['names none', false],
  ])('saves one check-in when its notice fails and the request %s', async (_what, isNamed) => {
    const clientId = await newClient();
    const ofClient = eq(s.checkIns.clientId, clientId);
    const [due] = await db.select().from(s.checkIns).where(ofClient);
    const request = {
      method: 'POST',
      url: `/v1/clients/${clientId}/check-ins`,
      body: {
        vitals: { weightKg: 69.5, bpSystolic: 190, bpDiastolic: 125 },
        adherenceRating: 4,
        ...(isNamed ? { checkInId: due?.id } : {}),
      },
    };
    const key = randomUUID();
    await refuseWrites('insert', 'notifications');
    const before = await vitalsOf(clientId);
    expect((await send(request, key)).status).toBe(500);
    await allowWrites();

    await expectProblem(await send(request, key), 409, 'ALREADY_SAVED');
    expect(await vitalsOf(clientId)).toBe(before + 1);
    const rows = await db.select().from(s.checkIns).where(ofClient);
    expect(rows.filter((row) => row.status === 'COMPLETED').map((row) => row.id)).toEqual([
      due?.id,
    ]);
  });

  it.each([
    ['PUT', 'goal', { activityLevel: 1.375 }],
    ['POST', 'goals', {}],
  ])('records nothing as saved when a %s to %s is refused', async (method, address, more) => {
    const clientId = await newClient();
    const key = randomUUID();
    const body = { ...goal, preset: 'LOSE', targetWeightKg: 30, ...more };
    const request = { method, url: `/v1/clients/${clientId}/${address}`, body };
    expect((await send(request, key)).status).toBe(422);
    expect(await rowOf(key)).toMatchObject({ savedAt: null, responseStatus: 422 });
  });
});

describe('the plan edits of the new Plan page, sent twice with one key', () => {
  const shownOf = ({ items }: Plan) =>
    items.map(({ id, foodId, portionGrams }) => ({ id, foodId, portionGrams }));
  const optionOf = ({ items }: Plan) => items.filter((i) => i.day === 1 && i.mealIndex === 0);
  const newMeals = (plan: Plan): Sent => ({
    method: 'POST',
    url: `/v1/meal-plans/${plan.plan.id}/regenerate`,
    body: { generationId: plan.plan.generationId, shown: shownOf(plan) },
  });
  const edit = ({ plan }: Plan, op: object): Sent => ({
    method: 'PATCH',
    url: `/v1/meal-plans/${plan.id}`,
    body: { ops: [op] },
  });
  const itemsOf = (planId: string) =>
    db
      .select()
      .from(s.mealPlanItems)
      .where(eq(s.mealPlanItems.planId, planId))
      .orderBy(s.mealPlanItems.id);

  it.each<[string, (plan: Plan) => Sent]>([
    ['fitted amounts', (plan) => edit(plan, { op: 'fit-amounts', mealIndex: 0, option: 1 })],
    ['a new option', (plan) => edit(plan, { op: 'add-option', mealIndex: 0 })],
    [
      'one new meal',
      (plan) => ({
        method: 'POST',
        url: `/v1/meal-plans/${plan.plan.id}/days/1/meals/0/regenerate`,
        body: { shown: optionOf(plan).map(({ id, foodId }) => ({ id, foodId })) },
      }),
    ],
    ['new meals', newMeals],
    [
      'a new plan',
      (plan) => ({
        method: 'POST',
        url: `/v1/clients/${plan.plan.clientId}/meal-plans/generate`,
        body: {},
      }),
    ],
  ])('saves %s once and gives the same answer', async (_what, make) => {
    const plan = await newPlan(await newClient());
    const request = make(plan);
    const key = randomUUID();
    const before = await written();
    const first = await send(request, key);
    expect(first.status).toBe(200);
    const after = await written();
    expect(after).not.toEqual(before);
    const items = await itemsOf(plan.plan.id);

    const again = await send(request, key);
    expect(again.status).toBe(200);
    expect(again.headers.get('x-idempotent-replay')).toBe('true');
    expect(await again.json()).toEqual(await first.json());
    expect(await written()).toEqual(after);
    expect(await itemsOf(plan.plan.id)).toEqual(items);
  });

  it('keeps the answer for a changed draft under its key, and a new key saves', async () => {
    const plan = await newPlan(await newClient());
    const stale = newMeals(plan);
    await made(addFood(plan));
    const key = randomUUID();
    await expectProblem(await send(stale, key), 409, 'PLAN_CHANGED');
    const now = await made<Plan>({ method: 'GET', url: `/v1/meal-plans/${plan.plan.id}` });

    const again = await send(stale, key);
    expect(again.status).toBe(409);
    expect(again.headers.get('x-idempotent-replay')).toBe('true');
    expect((await send(newMeals(now), randomUUID())).status).toBe(200);
  });

  it('adds a food once when a whole-plan save is repeated', async () => {
    const plan = await newPlan(await newClient());
    const { body } = addFood(plan);
    const save: Sent = { ...addFood(plan), body: { ...Object(body), shown: shownOf(plan) } };
    const key = randomUUID();
    expect((await send(save, key)).status).toBe(200);
    const again = await send(save, key);
    expect(again.status).toBe(200);
    expect(again.headers.get('x-idempotent-replay')).toBe('true');
    expect(await itemsOf(plan.plan.id)).toHaveLength(plan.items.length + 1);
    await expectProblem(await send(save, randomUUID()), 409, 'PLAN_CHANGED');
  });

  it('ignores the key of a check, and stores nothing', async () => {
    const plan = await newPlan(await newClient());
    const check: Sent = {
      method: 'POST',
      url: `/v1/meal-plans/${plan.plan.id}/check`,
      body: addFood(plan).body,
    };
    const before = await written();
    const items = await itemsOf(plan.plan.id);
    const key = randomUUID();
    for (const _time of [1, 2]) {
      const res = await send(check, key);
      expect(res.status).toBe(200);
      expect(res.headers.get('x-idempotent-replay')).toBeNull();
    }
    expect(await rowOf(key)).toBeUndefined();
    expect(await written()).toEqual(before);
    expect(await itemsOf(plan.plan.id)).toEqual(items);
  });

  it('runs again with the same key once the month has room', async () => {
    const plan = await newPlan(await newClient());
    const [tenant] = await db.select().from(s.tenantConfigs);
    if (!tenant) throw new Error('no tenant config');
    const setLimit = (monthlyGenerationQuota: number) =>
      upsertTenantConfig(db, {
        orgId: tenant.orgId,
        slug: tenant.slug,
        manifest: { ...manifest, aiConfig: { ...manifest.aiConfig, monthlyGenerationQuota } },
      });
    const key = randomUUID();
    await setLimit(1);
    await expectProblem(await send(newMeals(plan), key), 429, 'QUOTA_EXCEEDED');
    expect(await rowOf(key)).toBeUndefined();
    await setLimit(manifest.aiConfig.monthlyGenerationQuota);
    expect((await send(newMeals(plan), key)).status).toBe(200);
  });
});
