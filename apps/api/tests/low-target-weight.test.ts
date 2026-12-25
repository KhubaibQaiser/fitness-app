import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { count, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { TOKEN_TRANSPORT_BODY, TOKEN_TRANSPORT_HEADER } from '@gymos/core';
import { schema as s, seed, type Db, type SeedResult } from '@gymos/db';
import { hashPassword, resetPrincipalCache } from '@gymos/modules/identity';
import {
  resetManifestCache,
  resetRegistryCache,
  tenantManifestSchema,
} from '@gymos/modules/tenancy';
import { buildApp, type App } from '../src/app';
import { SIGNATURE_PNG } from './signature-png';

const PASSWORD = 'low-target-test-password';
const NOW = '2026-12-24T20:30:00.000Z';
const TURNS_19_TODAY_AT_OUTLET = '2007-12-25';
const TURNS_19_TOMORROW_AT_OUTLET = '2007-12-26';
const ADULT = '1994-03-12';
const REASON = 'The target weight is dangerously low for this height';

const manifest = tenantManifestSchema.parse(
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '../../../infra/tenants/pilot.json'), 'utf8'),
  ),
);

let app: App;
let db: Db;
let seeded: SeedResult;
let token = '';

const send = (method: string, url: string, body: unknown) =>
  app.request(url, {
    method,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

const addClient = async (dob: string | null = ADULT) => {
  const [client] = await db
    .insert(s.clients)
    .values({
      outletId: seeded.outletId,
      name: 'Low target client',
      sex: 'F',
      dob,
      heightCm: 165,
      activityLevel: 1.55,
    })
    .returning();
  if (!client) throw new Error('client insert failed');
  await db.insert(s.coachAssignments).values({
    coachId: seeded.coachId,
    clientId: client.id,
    outletId: seeded.outletId,
  });
  return client.id;
};

const goal = (targetWeightKg?: number) => ({
  preset: 'LOSE',
  rate: 'STANDARD',
  startWeightKg: 78,
  ...(targetWeightKg === undefined ? {} : { targetWeightKg }),
});
const saveGoal = (clientId: string, targetWeightKg: number, over: object = {}) =>
  send('PUT', `/v1/clients/${clientId}/goal`, {
    activityLevel: 1.375,
    ...goal(targetWeightKg),
    ...over,
  });
const createGoal = (clientId: string, targetWeightKg?: number) =>
  send('POST', `/v1/clients/${clientId}/goals`, goal(targetWeightKg));
const onboard = (targetWeightKg: number, dob: string | null = ADULT) =>
  send('POST', '/v1/clients/onboard', {
    client: {
      name: 'Onboarded',
      sex: 'F',
      ...(dob === null ? {} : { dob }),
      heightCm: 165,
      activityLevel: 1.55,
      intake: { signaturePngBase64: SIGNATURE_PNG, signedAt: NOW },
    },
    vitals: { weightKg: 78 },
    goal: goal(targetWeightKg),
  });
const goalsOf = (clientId: string) =>
  db.select().from(s.clientGoals).where(eq(s.clientGoals.clientId, clientId));

const expectRefused = async (res: Response, pointer: string) => {
  expect(res.status, await res.clone().text()).toBe(422);
  expect(await res.json()).toMatchObject({
    code: 'TARGET_WEIGHT_TOO_LOW',
    title: REASON,
    detail: REASON,
    errors: [{ pointer, detail: REASON }],
  });
};

beforeAll(async () => {
  vi.useFakeTimers({ now: new Date(NOW), toFake: ['Date'] });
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
  await db
    .update(s.outlets)
    .set({ timezone: 'Asia/Karachi' })
    .where(eq(s.outlets.id, seeded.outletId));
  app = buildApp({
    db,
    manifest,
    env: {
      JWT_ACCESS_SECRET: 'a-test-jwt-access-secret-that-is-long-enough',
      AI_MODE: 'fallback',
    },
  });
  const res = await app.request('/v1/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY },
    body: JSON.stringify({ email: 'coach@pilot.local', password: PASSWORD }),
  });
  token = ((await res.json()) as { accessToken: string }).accessToken;
});

afterAll(() => {
  vi.useRealTimers();
});

describe('a target weight under BMI 16 (O594)', () => {
  it('is refused on every route that saves a goal, and nothing is written', async () => {
    const clientId = await addClient();
    const before = await db.select({ n: count() }).from(s.clients);
    await expectRefused(await saveGoal(clientId, 43.55), '#/targetWeightKg');
    await expectRefused(await createGoal(clientId, 43.55), '#/targetWeightKg');
    await expectRefused(await onboard(43.55), '#/goal/targetWeightKg');
    expect(await goalsOf(clientId)).toEqual([]);
    expect(await db.select({ n: count() }).from(s.clients)).toEqual(before);
    const [client] = await db.select().from(s.clients).where(eq(s.clients.id, clientId));
    expect(client?.activityLevel).toBe(1.55);
  });

  it('is taken at exactly BMI 16, and in the underweight range', async () => {
    const clientId = await addClient();
    expect((await saveGoal(clientId, 43.56)).status).toBe(200);
    expect((await createGoal(clientId, 45)).status).toBe(200);
    expect((await onboard(43.56)).status).toBe(200);
  });

  it("starts on the 19th birthday, on the outlet's calendar", async () => {
    await expectRefused(
      await saveGoal(await addClient(TURNS_19_TODAY_AT_OUTLET), 40),
      '#/targetWeightKg',
    );
    await expectRefused(await onboard(40, TURNS_19_TODAY_AT_OUTLET), '#/goal/targetWeightKg');
    expect((await saveGoal(await addClient(TURNS_19_TOMORROW_AT_OUTLET), 40)).status).toBe(200);
    expect((await onboard(40, TURNS_19_TOMORROW_AT_OUTLET)).status).toBe(200);
  });

  it('is refused without a date of birth on every route, and other targets are taken (O636)', async () => {
    const clientId = await addClient(null);
    await expectRefused(await saveGoal(clientId, 43.55), '#/targetWeightKg');
    await expectRefused(await createGoal(clientId, 43.55), '#/targetWeightKg');
    await expectRefused(await onboard(43.55, null), '#/goal/targetWeightKg');
    expect(await goalsOf(clientId)).toEqual([]);
    expect((await saveGoal(clientId, 43.56)).status).toBe(200);
    expect((await createGoal(clientId, 45)).status).toBe(200);
    expect((await onboard(43.56, null)).status).toBe(200);
  });

  it.each(['', 'soon', '2010-02-30'])(
    'is refused with a stored date of birth that cannot be read: %j (O636)',
    async (dob) => {
      const clientId = await addClient(dob);
      await expectRefused(await saveGoal(clientId, 43.55), '#/targetWeightKg');
      await expectRefused(await createGoal(clientId, 43.55), '#/targetWeightKg');
      expect((await saveGoal(clientId, 43.56)).status).toBe(200);
    },
  );

  it('is not looked for in a goal without a target', async () => {
    expect((await createGoal(await addClient())).status).toBe(200);
  });

  it('leaves a goal on file as it is, until it is saved again', async () => {
    const clientId = await addClient();
    expect((await saveGoal(clientId, 60)).status).toBe(200);
    await db
      .update(s.clientGoals)
      .set({ targetWeightKg: 40 })
      .where(eq(s.clientGoals.clientId, clientId));
    await expectRefused(await saveGoal(clientId, 40, { rate: 'CONSERVATIVE' }), '#/targetWeightKg');
    expect(await goalsOf(clientId)).toMatchObject([
      { status: 'ACTIVE', rate: 'STANDARD', targetWeightKg: 40 },
    ]);
  });
});
