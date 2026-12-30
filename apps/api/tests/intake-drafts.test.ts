import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { TOKEN_TRANSPORT_BODY, TOKEN_TRANSPORT_HEADER } from '@gymos/core';
import { schema, seed, type Db, type SeedResult } from '@gymos/db';
import { hashPassword, resetPrincipalCache } from '@gymos/modules/identity';
import { runNightly } from '@gymos/modules/maintenance';
import {
  resetManifestCache,
  resetRegistryCache,
  tenantManifestSchema,
} from '@gymos/modules/tenancy';
import { buildApp, type App } from '../src/app';
import { issueAccessToken, verifyAccessToken } from '../src/auth/jwt';
import {
  intakeDraftList,
  intakeDraftResponse,
  problem,
  pulseResponse,
  todayResponse,
} from '../src/schemas';

const JWT_SECRET = 'a-test-jwt-access-secret-that-is-long-enough';
const PASSWORD = 'pilot-coach-test-password';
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
/** The seeded coach: COACH and org-wide ORG_ADMIN, with a coach profile. */
let tokenA = '';
/**
 * Another coach in the same outlet, who is also an org-wide admin there: onboarding's gate
 * (client.create) lets them in, so only the owning-coach filter keeps the seeded coach's drafts away.
 */
let tokenB = '';
/** A coach who is the admin of another org. */
let tokenOther = '';
/** An org admin of the pilot org with no coach profile. */
let tokenAdmin = '';
let tokenHere = '';
let tokenThere = '';

const newUser = async (email: string) => {
  const [user] = await db
    .insert(schema.users)
    .values({ email, name: email, locale: 'en', passwordHash: await hashPassword(PASSWORD) })
    .returning();
  if (!user) throw new Error('user insert failed');
  return user;
};

const login = async (email: string) => {
  const res = await app.request('/v1/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  expect(res.status).toBe(200);
  return ((await res.json()) as { accessToken: string }).accessToken;
};

const call = (method: string, url: string, token: string, body?: unknown) =>
  app.request(url, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

const create = async (token: string, name: string, step = 2) => {
  const res = await call('POST', '/v1/intake-drafts', token, {
    step,
    data: { client: { name, sex: 'F' }, vitals: { weightKg: 70 } },
  });
  expect(res.status).toBe(201);
  return intakeDraftResponse.parse(await res.json());
};

const listIds = async (token: string) => {
  const res = await call('GET', '/v1/intake-drafts', token);
  expect(res.status).toBe(200);
  return intakeDraftList.parse(await res.json()).items.map((d) => d.id);
};

const today = async (token: string, scope?: 'mine' | 'all') =>
  todayResponse.parse(
    await (
      await call('GET', `/v1/today${scope === undefined ? '' : `?scope=${scope}`}`, token)
    ).json(),
  );

const pulse = async (token: string, scope?: 'mine' | 'all') => {
  const res = await call('GET', `/v1/pulse${scope === undefined ? '' : `?scope=${scope}`}`, token);
  expect(res.status).toBe(200);
  return pulseResponse.parse(await res.json());
};

const stored = async (draftId: string) =>
  (await db.select().from(schema.intakeDrafts).where(eq(schema.intakeDrafts.id, draftId)))[0];

/** Moves a draft's last save into the past. */
const DAY_MS = 86_400_000;
const savedAgo = (draftId: string, ago: { days: number; minutes?: number }) =>
  db
    .update(schema.intakeDrafts)
    .set({
      updatedAt: new Date(
        Date.now() - ago.days * DAY_MS - (ago.minutes ?? 0) * 60_000,
      ).toISOString(),
    })
    .where(eq(schema.intakeDrafts.id, draftId));

/** A problem body without its request id, to compare two answers. */
const problemOf = async (res: Response) => {
  const { requestId: _requestId, ...rest } = problem.parse(await res.json());
  return rest;
};

const onboardBody = (name: string, draftId?: string) => ({
  client: {
    name,
    sex: 'F',
    heightCm: 165,
    activityLevel: 1.375,
    intake: { signaturePngBase64: SIGNATURE, signedAt: new Date().toISOString() },
  },
  vitals: { weightKg: 70 },
  goal: { preset: 'LOSE', rate: 'STANDARD', startWeightKg: 70, targetWeightKg: 64 },
  ...(draftId === undefined ? {} : { draftId }),
});

beforeAll(async () => {
  resetManifestCache();
  resetRegistryCache();
  resetPrincipalCache();
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, {
    migrationsFolder: path.resolve(import.meta.dirname, '../../../packages/db/migrations'),
  });
  db = pglite as unknown as Db;
  seeded = await seed(db, {
    coachPasswordHash: await hashPassword(PASSWORD),
    tenantManifest: manifest as unknown as Record<string, unknown>,
    tenantSlug: manifest.slug,
  });

  const coachB = await newUser('coach-b@pilot.local');
  await db.insert(schema.memberships).values([
    { userId: coachB.id, role: 'COACH', orgId: seeded.orgId, outletId: seeded.outletId },
    { userId: coachB.id, role: 'ORG_ADMIN', orgId: seeded.orgId },
  ]);
  await db.insert(schema.coaches).values({ userId: coachB.id });

  const admin = await newUser('admin@pilot.local');
  await db
    .insert(schema.memberships)
    .values({ userId: admin.id, role: 'ORG_ADMIN', orgId: seeded.orgId });

  const [org] = await db.insert(schema.organizations).values({ name: 'Other Gym' }).returning();
  if (!org) throw new Error('org insert failed');
  const [outlet] = await db
    .insert(schema.outlets)
    .values({ orgId: org.id, name: 'Other Branch', timezone: 'Asia/Karachi' })
    .returning();
  if (!outlet) throw new Error('outlet insert failed');
  const other = await newUser('coach@other.local');
  await db.insert(schema.memberships).values([
    { userId: other.id, role: 'COACH', orgId: org.id, outletId: outlet.id },
    { userId: other.id, role: 'ORG_ADMIN', orgId: org.id },
  ]);
  await db.insert(schema.coaches).values({ userId: other.id });

  app = buildApp({ db, manifest, env: { JWT_ACCESS_SECRET: JWT_SECRET, AI_MODE: 'fallback' } });
  tokenA = await login('coach@pilot.local');
  tokenB = await login('coach-b@pilot.local');
  tokenOther = await login('coach@other.local');
  tokenAdmin = await login('admin@pilot.local');

  const both = await newUser('coach-both@pilot.local');
  await db.insert(schema.memberships).values([
    { userId: both.id, role: 'COACH', orgId: seeded.orgId, outletId: seeded.outletId },
    { userId: both.id, role: 'COACH', orgId: org.id, outletId: outlet.id },
  ]);
  await db.insert(schema.coaches).values({ userId: both.id });
  const claims = await verifyAccessToken(await login('coach-both@pilot.local'), JWT_SECRET);
  if (claims === null) throw new Error('login returned an unreadable token');
  const tokenIn = async (orgId: string, outletId: string) =>
    (await issueAccessToken({ ...claims, orgId, outletId }, JWT_SECRET)).token;
  tokenHere = await tokenIn(seeded.orgId, seeded.outletId);
  tokenThere = await tokenIn(org.id, outlet.id);
});

describe('the draft endpoints', () => {
  it('create answers 201, read 200 with the fields, autosave 200, discard 204, then 404', async () => {
    const draft = await create(tokenA, 'Sara');
    expect(draft).toMatchObject({ clientName: 'Sara', step: 2 });
    expect(draft.data).toEqual({ client: { name: 'Sara', sex: 'F' }, vitals: { weightKg: 70 } });

    const got = await call('GET', `/v1/intake-drafts/${draft.id}`, tokenA);
    expect(got.status).toBe(200);
    expect(intakeDraftResponse.parse(await got.json())).toEqual(draft);

    const saved = await call('PUT', `/v1/intake-drafts/${draft.id}`, tokenA, {
      step: 3,
      data: { client: { name: 'Sara Khan' }, goal: { preset: 'LOSE' } },
    });
    expect(saved.status).toBe(200);
    const after = intakeDraftResponse.parse(await saved.json());
    // Last write wins: the fields are replaced, not merged.
    expect(after).toMatchObject({ id: draft.id, step: 3, clientName: 'Sara Khan' });
    expect(after.data).toEqual({ client: { name: 'Sara Khan' }, goal: { preset: 'LOSE' } });

    const gone = await call('DELETE', `/v1/intake-drafts/${draft.id}`, tokenA);
    expect(gone.status).toBe(204);
    expect(await gone.text()).toBe('');
    expect((await call('GET', `/v1/intake-drafts/${draft.id}`, tokenA)).status).toBe(404);
    expect(await stored(draft.id)).toBeUndefined();
  });

  it('lists the coach drafts newest save first, with the expiry 30 days after the save', async () => {
    const older = await create(tokenA, 'Older');
    const newer = await create(tokenA, '');
    await savedAgo(older.id, { days: 1 });
    const res = await call('GET', '/v1/intake-drafts', tokenA);
    const items = intakeDraftList.parse(await res.json()).items;
    const ids = items.map((d) => d.id);
    expect(ids.indexOf(newer.id)).toBeLessThan(ids.indexOf(older.id));
    const listed = items.find((d) => d.id === newer.id);
    expect(listed).toEqual({
      id: newer.id,
      clientName: null,
      step: 2,
      updatedAt: newer.updatedAt,
      expiresAt: newer.expiresAt,
    });
    expect(Date.parse(newer.expiresAt) - Date.parse(newer.updatedAt)).toBe(30 * DAY_MS);
  });

  it('saves half-typed values that onboarding would refuse', async () => {
    const res = await call('POST', '/v1/intake-drafts', tokenA, {
      step: 1,
      data: {
        client: { name: 'S', dob: '1990-0', email: 'sara@', heightCm: 16 },
        vitals: { weightKg: 7 },
        goal: { targetKcal: 100 },
      },
    });
    expect(res.status).toBe(201);
  });

  it.each([
    ['a step below 1', { step: 0, data: {} }],
    ['a step above 5', { step: 6, data: {} }],
    ['a step that is not a whole number', { step: 2.5, data: {} }],
    ['an unknown field', { step: 1, data: { notes: 'x' } }],
    ['an unknown nested field', { step: 1, data: { client: { nickname: 'S' } } }],
    ['the signature', { step: 5, data: { client: { intake: { signaturePngBase64: SIGNATURE } } } }],
    ['the signing time', { step: 5, data: { client: { intake: { signedAt: '2026-11-30' } } } }],
    ['a value of the wrong type', { step: 1, data: { client: { heightCm: '165' } } }],
    ['a date of birth longer than a date', { step: 1, data: { client: { dob: '1990-01-011' } } }],
  ])('refuses %s with 422 and saves nothing', async (_, body) => {
    const before = await listIds(tokenA);
    const res = await call('POST', '/v1/intake-drafts', tokenA, body);
    expect(res.status).toBe(422);
    expect(await listIds(tokenA)).toEqual(before);
  });

  it('refuses the signature on an autosave too, and keeps the draft as it was', async () => {
    const draft = await create(tokenA, 'No signature');
    const res = await call('PUT', `/v1/intake-drafts/${draft.id}`, tokenA, {
      step: 5,
      data: { client: { intake: { signaturePngBase64: SIGNATURE, signedAt: '2026-11-30' } } },
    });
    expect(res.status).toBe(422);
    expect(await stored(draft.id)).toMatchObject({ step: 2, data: draft.data });
  });

  it('refuses data over 32 KB with 422 and a sentence', async () => {
    const big = {
      step: 4,
      data: { client: { medicalFlags: { conditions: Array(400).fill('x'.repeat(100)) } } },
    };
    const res = await call('POST', '/v1/intake-drafts', tokenA, big);
    expect(res.status).toBe(422);
    const body = problem.parse(await res.json());
    expect(body.code).toBe('DRAFT_TOO_LARGE');
    expect(body.title).toMatch(/^[A-Z].*\.$/);

    const draft = await create(tokenA, 'Grows too large');
    expect((await call('PUT', `/v1/intake-drafts/${draft.id}`, tokenA, big)).status).toBe(422);
  });

  it('answers 404 to an id with no draft, on read, autosave and discard', async () => {
    const missing = '01936f0e-0000-7000-8000-000000000000';
    expect((await call('GET', `/v1/intake-drafts/${missing}`, tokenA)).status).toBe(404);
    expect(
      (await call('PUT', `/v1/intake-drafts/${missing}`, tokenA, { step: 1, data: {} })).status,
    ).toBe(404);
    expect((await call('DELETE', `/v1/intake-drafts/${missing}`, tokenA)).status).toBe(404);
  });

  it('answers 403 COACH_REQUIRED to an admin with no coach profile', async () => {
    const res = await call('POST', '/v1/intake-drafts', tokenAdmin, { step: 1, data: {} });
    expect(res.status).toBe(403);
    expect(problem.parse(await res.json()).code).toBe('COACH_REQUIRED');
    expect((await call('GET', '/v1/intake-drafts', tokenAdmin)).status).toBe(403);
  });

  it('answers 401 without a sign-in', async () => {
    expect((await app.request('/v1/intake-drafts')).status).toBe(401);
  });
});

describe.each([
  ['another coach in the same outlet', () => tokenB],
  ['a coach who is admin of another org', () => tokenOther],
])('a draft seen by %s', (_, token) => {
  it('reads as 404, the same answer as an id with no draft', async () => {
    const draft = await create(tokenA, 'Private read');
    const refused = await call('GET', `/v1/intake-drafts/${draft.id}`, token());
    expect(refused.status).toBe(404);
    const missing = await call(
      'GET',
      '/v1/intake-drafts/01936f0e-0000-7000-8000-000000000001',
      token(),
    );
    expect(await problemOf(refused)).toEqual(await problemOf(missing));
  });

  it('answers 404 to an autosave and stays as it was', async () => {
    const draft = await create(tokenA, 'Private save');
    const res = await call('PUT', `/v1/intake-drafts/${draft.id}`, token(), { step: 5, data: {} });
    expect(res.status).toBe(404);
    expect(await stored(draft.id)).toMatchObject({ step: 2, data: draft.data });
  });

  it('answers 404 to a discard and survives', async () => {
    const draft = await create(tokenA, 'Private discard');
    expect((await call('DELETE', `/v1/intake-drafts/${draft.id}`, token())).status).toBe(404);
    expect(await stored(draft.id)).toBeDefined();
  });

  it('is in neither their list nor their Today, mine or all', async () => {
    const draft = await create(tokenA, 'Private list');
    expect(await listIds(token())).not.toContain(draft.id);
    for (const scope of ['mine', 'all'] as const) {
      const queue = await today(token(), scope);
      expect(queue.groups.intakeDrafts.map((d) => d.id)).not.toContain(draft.id);
      expect(queue.counts.intakeDrafts).toBe(queue.groups.intakeDrafts.length);
    }
  });
});

describe('expiry', () => {
  it('a draft saved 30 days and a minute ago is gone from every read', async () => {
    const draft = await create(tokenA, 'Expired');
    await savedAgo(draft.id, { days: 30, minutes: 1 });
    expect(await listIds(tokenA)).not.toContain(draft.id);
    expect((await call('GET', `/v1/intake-drafts/${draft.id}`, tokenA)).status).toBe(404);
    expect(
      (await call('PUT', `/v1/intake-drafts/${draft.id}`, tokenA, { step: 3, data: {} })).status,
    ).toBe(404);
    expect((await call('DELETE', `/v1/intake-drafts/${draft.id}`, tokenA)).status).toBe(404);
    for (const scope of ['mine', 'all'] as const) {
      expect((await today(tokenA, scope)).groups.intakeDrafts.map((d) => d.id)).not.toContain(
        draft.id,
      );
    }
    // Hidden before the cleanup runs; the nightly run then deletes it.
    expect(await stored(draft.id)).toBeDefined();
    await runNightly(db, 'Asia/Karachi');
    expect(await stored(draft.id)).toBeUndefined();
  });

  it('a draft saved 29 days ago stays everywhere, the nightly run included', async () => {
    const draft = await create(tokenA, 'Recent');
    await savedAgo(draft.id, { days: 29 });
    await runNightly(db, 'Asia/Karachi');
    expect(await listIds(tokenA)).toContain(draft.id);
    expect((await call('GET', `/v1/intake-drafts/${draft.id}`, tokenA)).status).toBe(200);
    expect((await today(tokenA)).groups.intakeDrafts.map((d) => d.id)).toContain(draft.id);
  });
});

const onboard = (token: string, body: unknown, key: string = randomUUID()) =>
  app.request('/v1/clients/onboard', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
      'idempotency-key': key,
    },
    body: JSON.stringify(body),
  });

const clientsNamed = (name: string) =>
  db.select({ id: schema.clients.id }).from(schema.clients).where(eq(schema.clients.name, name));

const expectDraftGone = async (res: Response) => {
  expect(res.status).toBe(409);
  expect(await problemOf(res)).toEqual({
    type: 'https://gymos.app/problems/draft-gone',
    title: 'This draft is no longer available',
    status: 409,
    code: 'DRAFT_GONE',
  });
};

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

describe('a draft belongs to the gym it was started in', () => {
  it('is listed, counted and opened in that gym', async () => {
    const here = await create(tokenHere, 'Started here');
    const there = await create(tokenThere, 'Started there');
    for (const [token, own, elsewhere] of [
      [tokenHere, here, there],
      [tokenThere, there, here],
    ] as const) {
      expect(await listIds(token)).toEqual([own.id]);
      const queue = await today(token);
      expect(queue.groups.intakeDrafts.map((d) => d.id)).toEqual([own.id]);
      expect((await pulse(token)).counts.intakeDrafts).toBe(1);
      expect((await call('GET', `/v1/intake-drafts/${own.id}`, token)).status).toBe(200);
      expect((await call('GET', `/v1/intake-drafts/${elsewhere.id}`, token)).status).toBe(404);
    }
  });

  it('is saved, discarded and finished in that gym', async () => {
    const draft = await create(tokenHere, 'Finished here');
    const before = await stored(draft.id);
    const url = `/v1/intake-drafts/${draft.id}`;
    expect((await call('PUT', url, tokenThere, { step: 5, data: {} })).status).toBe(404);
    expect((await call('DELETE', url, tokenThere)).status).toBe(404);
    await expectDraftGone(await onboard(tokenThere, onboardBody('Finished here', draft.id)));
    expect(await stored(draft.id)).toEqual(before);
    expect(await clientsNamed('Finished here')).toEqual([]);

    expect((await onboard(tokenHere, onboardBody('Finished here', draft.id))).status).toBe(200);
    expect(await clientsNamed('Finished here')).toEqual([{ id: draft.id }]);
  });

  it('answers a repeated request from that gym only', async () => {
    const draft = await create(tokenHere, 'Repeated here');
    const body = onboardBody('Repeated here', draft.id);
    const key = randomUUID();
    const made = await onboard(tokenHere, body, key);
    expect(made.status).toBe(200);

    await expectDraftGone(await onboard(tokenThere, body, key));
    const replay = await onboard(tokenHere, body, key);
    expect(replay.headers.get('x-idempotent-replay')).toBe('true');
    expect(await replay.json()).toEqual(await made.json());
    expect(await clientsNamed('Repeated here')).toEqual([{ id: draft.id }]);
  });
});

describe('onboarding with draftId (O491)', () => {
  it("deletes the coach's own draft and gives the client its id", async () => {
    const draft = await create(tokenA, 'Onboard mine');
    expect((await call('GET', `/v1/clients/${draft.id}`, tokenA)).status).toBe(404);
    const res = await onboard(tokenA, onboardBody('Onboard mine', draft.id));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ client: { id: draft.id, name: 'Onboard mine' } });
    expect((await call('GET', `/v1/clients/${draft.id}`, tokenA)).status).toBe(200);
    expect(await stored(draft.id)).toBeUndefined();
    expect((await call('GET', `/v1/intake-drafts/${draft.id}`, tokenA)).status).toBe(404);
    expect((await today(tokenA)).groups.intakeDrafts.map((d) => d.id)).not.toContain(draft.id);
  });

  it('makes one client from overlapping creates with a new key and a changed answer', async () => {
    const name = 'Overlap with a new key';
    const draft = await create(tokenA, name);
    const body = onboardBody(name, draft.id);
    const hold = holdNextTransaction();

    const held = onboard(tokenA, body);
    await hold.started;
    const winner = await onboard(tokenA, { ...body, vitals: { weightKg: 71 } });
    hold.release();

    expect(winner.status).toBe(200);
    await expectDraftGone(await held);
    expect(await clientsNamed(name)).toEqual([{ id: draft.id }]);
  });

  it('makes one client from overlapping creates with the same key', async () => {
    const name = 'Overlap with the same key';
    const draft = await create(tokenA, name);
    const body = onboardBody(name, draft.id);
    const key = randomUUID();
    const hold = holdNextTransaction();

    const held = onboard(tokenA, body, key);
    await hold.started;
    const overlap = await onboard(tokenA, body, key);
    hold.release();

    expect(overlap.status).toBe(409);
    expect(await problemOf(overlap)).toMatchObject({ code: 'IDEMPOTENCY_IN_PROGRESS' });
    expect((await held).status).toBe(200);
    expect(await clientsNamed(name)).toEqual([{ id: draft.id }]);
  });

  it('refuses a repeat with a new key after the create, and replays the same key', async () => {
    const draft = await create(tokenA, 'Onboard repeat');
    const body = onboardBody('Onboard repeat', draft.id);
    const key = randomUUID();
    const made = await onboard(tokenA, body, key);
    expect(made.status).toBe(200);

    await expectDraftGone(await onboard(tokenA, body));
    const replay = await onboard(tokenA, body, key);
    expect(replay.headers.get('x-idempotent-replay')).toBe('true');
    expect(await replay.json()).toEqual(await made.json());
    expect(await clientsNamed('Onboard repeat')).toEqual([{ id: draft.id }]);
  });

  it("refuses another coach's draft and another organization's, and leaves them alone", async () => {
    for (const owner of [tokenB, tokenOther]) {
      const theirs = await create(owner, 'Not my draft');
      await expectDraftGone(await onboard(tokenA, onboardBody('Onboard theirs', theirs.id)));
      expect((await call('GET', `/v1/intake-drafts/${theirs.id}`, owner)).status).toBe(200);

      expect((await onboard(owner, onboardBody('Onboard their own', theirs.id))).status).toBe(200);
      await expectDraftGone(await onboard(tokenA, onboardBody('Onboard theirs', theirs.id)));
    }
    expect(await clientsNamed('Onboard theirs')).toEqual([]);
  });

  it("refuses the coach's own expired draft and leaves it for the nightly run", async () => {
    const draft = await create(tokenA, 'Onboard expired');
    await savedAgo(draft.id, { days: 30, minutes: 1 });
    await expectDraftGone(await onboard(tokenA, onboardBody('Onboard expired', draft.id)));
    expect(await stored(draft.id)).toBeDefined();
    expect(await clientsNamed('Onboard expired')).toEqual([]);
  });

  it('keeps the draft when onboarding fails inside its transaction', async () => {
    const draft = await create(tokenA, 'Onboard refused');
    const body = onboardBody('Onboard refused', draft.id);
    // Valid input, but no diet fits: the protein and fat minimums for 200 kg exceed the energy
    // a 70% body fat client burns, so the goal step refuses it and the transaction rolls back.
    const res = await call('POST', '/v1/clients/onboard', tokenA, {
      ...body,
      client: { ...body.client, activityLevel: 1.2 },
      vitals: { weightKg: 200 },
      goal: {
        preset: 'RECOMP',
        rate: 'STANDARD',
        startWeightKg: 200,
        targetWeightKg: 150,
        bodyFatPct: 70,
      },
    });
    expect(res.status).toBe(422);
    expect(problem.parse(await res.json()).code).toBe('NUTRITION_REFUSAL');
    expect(await stored(draft.id)).toBeDefined();
    expect((await call('GET', `/v1/intake-drafts/${draft.id}`, tokenA)).status).toBe(200);

    const corrected = await onboard(tokenA, body);
    expect(corrected.status).toBe(200);
    expect(await clientsNamed('Onboard refused')).toEqual([{ id: draft.id }]);
  });

  it('refuses a draft that was discarded', async () => {
    const draft = await create(tokenA, 'Onboard discarded');
    expect((await call('DELETE', `/v1/intake-drafts/${draft.id}`, tokenA)).status).toBe(204);
    await expectDraftGone(await onboard(tokenA, onboardBody('Onboard discarded', draft.id)));
    expect(await clientsNamed('Onboard discarded')).toEqual([]);
  });

  it('creates a client on every send without a draftId', async () => {
    expect((await onboard(tokenA, onboardBody('Onboard no draft'))).status).toBe(200);
    expect((await onboard(tokenA, onboardBody('Onboard no draft'))).status).toBe(200);
    expect(await clientsNamed('Onboard no draft')).toHaveLength(2);
  });
});

describe('Today and the pulse', () => {
  it("list the coach's own drafts, newest first, with mine and with all", async () => {
    await create(tokenA, 'Today one');
    await create(tokenB, 'Today coach B');
    const own = await listIds(tokenA);
    for (const scope of [undefined, 'mine', 'all'] as const) {
      const queue = await today(tokenA, scope);
      expect(queue.groups.intakeDrafts.map((d) => d.id)).toEqual(own);
      expect(queue.counts.intakeDrafts).toBe(own.length);
      expect((await pulse(tokenA, scope)).counts.intakeDrafts).toBe(own.length);
    }
    expect((await today(tokenB)).counts.intakeDrafts).toBe((await listIds(tokenB)).length);
  });

  it('show none to an admin with no coach profile, while drafts exist', async () => {
    expect(await listIds(tokenA)).not.toEqual([]);
    const queue = await today(tokenAdmin);
    expect(queue.scope).toBe('all');
    expect(queue.groups.intakeDrafts).toEqual([]);
    expect(queue.counts.intakeDrafts).toBe(0);
    expect((await pulse(tokenAdmin)).counts.intakeDrafts).toBe(0);
  });

  it('carry the client name, step and last save for the UI to phrase', async () => {
    const draft = await create(tokenA, 'Sara', 3);
    const item = (await today(tokenA)).groups.intakeDrafts.find((d) => d.id === draft.id);
    expect(item).toEqual({
      id: draft.id,
      clientName: 'Sara',
      step: 3,
      updatedAt: draft.updatedAt,
      expiresAt: draft.expiresAt,
    });
  });

  it('change the pulse ETag on an autosave and on a discard', async () => {
    const draft = await create(tokenA, 'ETag');
    const first = (await pulse(tokenA)).etag;
    expect(
      (await call('PUT', `/v1/intake-drafts/${draft.id}`, tokenA, { step: 2, data: draft.data }))
        .status,
    ).toBe(200);
    const saved = (await pulse(tokenA)).etag;
    expect(saved).not.toBe(first);
    expect((await call('DELETE', `/v1/intake-drafts/${draft.id}`, tokenA)).status).toBe(204);
    expect((await pulse(tokenA)).etag).not.toBe(saved);
  });
});
