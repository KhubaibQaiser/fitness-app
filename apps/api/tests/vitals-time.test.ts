import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it } from 'vitest';
import { TOKEN_TRANSPORT_BODY, TOKEN_TRANSPORT_HEADER } from '@gymos/core';
import {
  dbTimestampToMillis,
  iso,
  nowIso,
  parseDbTimestamp,
  schema as s,
  seed,
  type Db,
  type SeedResult,
} from '@gymos/db';
import { hashPassword, resetPrincipalCache } from '@gymos/modules/identity';
import {
  resetManifestCache,
  resetRegistryCache,
  tenantManifestSchema,
} from '@gymos/modules/tenancy';
import { buildApp, type App } from '../src/app';

const PASSWORD = randomUUID();
const manifest = tenantManifestSchema.parse(
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '../../../infra/tenants/pilot.json'), 'utf8'),
  ),
);

let app: App;
let db: Db;
let seeded: SeedResult;
let token = '';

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
  const res = await app.request('/v1/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY },
    body: JSON.stringify({ email: 'coach@pilot.local', password: PASSWORD }),
  });
  token = ((await res.json()) as { accessToken: string }).accessToken;
}, 60_000);

const addClient = async () => {
  const [client] = await db
    .insert(s.clients)
    .values({ outletId: seeded.outletId, name: 'Time client', sex: 'F', heightCm: 165 })
    .returning();
  if (!client) throw new Error('client insert failed');
  await db
    .insert(s.coachAssignments)
    .values({ coachId: seeded.coachId, clientId: client.id, outletId: seeded.outletId });
  return client.id;
};

const send = (url: string, body?: unknown, headers: Record<string, string> = {}) =>
  app.request(url, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

type Reading = { weightKg: number; recordedAt: string };
const record = (clientId: string, body: Partial<Reading>, headers?: Record<string, string>) =>
  send(`/v1/clients/${clientId}/vitals`, { weightKg: 70, ...body }, headers);
const history = async (clientId: string) =>
  ((await (await send(`/v1/clients/${clientId}/vitals`)).json()) as { items: Reading[] }).items;
const fromNow = (by: { minutes?: number; hours?: number }) =>
  iso(parseDbTimestamp(nowIso()).plus(by).toUTC());

describe('the time a reading is sent with', () => {
  it.each([
    ['2 minutes ahead', fromNow({ minutes: 2 })],
    ['3 hours ahead', fromNow({ hours: 3 })],
    ['beyond the last four-digit year', '9999-12-31T23:00:00-23:59'],
  ])("is stored as the server's when it lies %s", async (_label, recordedAt) => {
    const clientId = await addClient();
    const before = Date.now();
    const res = await record(clientId, { recordedAt });
    expect(res.status, await res.clone().text()).toBe(200);
    const [saved] = await history(clientId);
    const at = dbTimestampToMillis(saved?.recordedAt ?? '');
    expect(at).toBeGreaterThanOrEqual(before - 1);
    expect(at).toBeLessThanOrEqual(Date.now());
  });

  it('is kept when it lies in the past, so a reading sent late stands under a newer one', async () => {
    const clientId = await addClient();
    const recordedAt = fromNow({ minutes: -20 });
    await record(clientId, { weightKg: 71 });
    await record(clientId, { weightKg: 72, recordedAt });
    const items = await history(clientId);
    expect(items.map((one) => one.weightKg)).toEqual([71, 72]);
    expect(dbTimestampToMillis(items[1]?.recordedAt ?? '')).toBe(dbTimestampToMillis(recordedAt));
  });

  it.each(['yesterday', '2026-12-25', '2026-02-30T10:00:00Z', '2016-01-01T10:00:00Z'])(
    'is refused: %s',
    async (recordedAt) => {
      const clientId = await addClient();
      const res = await record(clientId, { recordedAt });
      expect(res.status).toBe(422);
      expect(await res.json()).toMatchObject({ errors: [{ pointer: '#/recordedAt' }] });
      expect(await history(clientId)).toEqual([]);
    },
  );

  it('gives one reading for a repeat with the same key', async () => {
    const clientId = await addClient();
    const body = { recordedAt: fromNow({ hours: 3 }) };
    const headers = { 'idempotency-key': randomUUID() };
    const first: unknown = await (await record(clientId, body, headers)).json();
    expect(await (await record(clientId, body, headers)).json()).toEqual(first);
    expect(await history(clientId)).toHaveLength(1);
  });
});

describe('the time of a weigh-in in a check-in', () => {
  const checkIn = (clientId: string, recordedAt: string) =>
    send(`/v1/clients/${clientId}/check-ins`, {
      vitals: { weightKg: 70, recordedAt },
      adherenceRating: 4,
    });

  it('is still refused 3 hours ahead', async () => {
    const res = await checkIn(seeded.demoClientId, fromNow({ hours: 3 }));
    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({ errors: [{ pointer: '#/vitals/recordedAt' }] });
  });

  it('is still stored as it was sent 2 minutes ahead', async () => {
    const recordedAt = fromNow({ minutes: 2 });
    const res = await checkIn(seeded.demoClientId, recordedAt);
    expect(res.status, await res.clone().text()).toBe(200);
    const [latest] = await history(seeded.demoClientId);
    expect(dbTimestampToMillis(latest?.recordedAt ?? '')).toBe(dbTimestampToMillis(recordedAt));
  });
});
