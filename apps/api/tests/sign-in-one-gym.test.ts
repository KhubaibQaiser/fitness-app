import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { and, eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it } from 'vitest';
import { TOKEN_TRANSPORT_BODY, TOKEN_TRANSPORT_HEADER } from '@gymos/core';
import { nowIso, schema as s, type Db } from '@gymos/db';
import { hashPassword } from '@gymos/modules/identity';
import {
  resetManifestCache,
  resetRegistryCache,
  tenantManifestSchema,
  upsertTenantConfig,
} from '@gymos/modules/tenancy';
import { buildApp, type App } from '../src/app';
import { issueAccessToken, verifyAccessToken } from '../src/auth/jwt';

const JWT_SECRET = 'a-test-jwt-access-secret-that-is-long-enough';
const PASSWORD = randomUUID();

const manifest = tenantManifestSchema.parse(
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '../../../infra/tenants/pilot.json'), 'utf8'),
  ),
);

type Gym = { name: string; orgId: string; outletId: string };
type Tokens = { accessToken: string; refreshToken: string; me: unknown };
type SignedInWithTwoGyms = { first: Gym; signedIn: Tokens };

let app: App;
let db: Db;

const addGym = async (name: string): Promise<Gym> => {
  const [org] = await db.insert(s.organizations).values({ name }).returning();
  if (!org) throw new Error('org insert failed');
  const [outlet] = await db
    .insert(s.outlets)
    .values({ orgId: org.id, name: `${name} Branch`, timezone: 'Asia/Karachi' })
    .returning();
  if (!outlet) throw new Error('outlet insert failed');
  return { name, orgId: org.id, outletId: outlet.id };
};

const addCoach = async (gyms: Gym[]) => {
  const email = `${randomUUID()}@one-gym.local`;
  const [user] = await db
    .insert(s.users)
    .values({ email, name: 'Demo coach', passwordHash: await hashPassword(PASSWORD) })
    .returning();
  if (!user) throw new Error('user insert failed');
  const [coach] = await db.insert(s.coaches).values({ userId: user.id }).returning();
  if (!coach) throw new Error('coach insert failed');
  const clientIds: string[] = [];
  for (const { orgId, outletId } of gyms) {
    await db.insert(s.memberships).values({ userId: user.id, role: 'COACH', orgId, outletId });
    const [client] = await db
      .insert(s.clients)
      .values({ outletId, name: 'Assigned Client', sex: 'M' })
      .returning();
    if (!client) throw new Error('client insert failed');
    await db
      .insert(s.coachAssignments)
      .values({ coachId: coach.id, clientId: client.id, outletId });
    clientIds.push(client.id);
  }
  return { userId: user.id, email, clientIds };
};

const login = (email: string) =>
  app.request('/v1/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY },
    body: JSON.stringify({ email, password: PASSWORD }),
  });

const renew = (refreshToken: string) =>
  app.request('/v1/auth/refresh', {
    method: 'POST',
    headers: { 'content-type': 'application/json', [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY },
    body: JSON.stringify({ refreshToken }),
  });

const signInWithTwoGyms = async () => {
  const first = await addGym('Joined First Gym');
  const second = await addGym('Joined Second Gym');
  for (const [gym, currency] of [
    [first, 'AED'],
    [second, 'PKR'],
  ] as const) {
    const slug = `gym-${gym.orgId}`;
    await upsertTenantConfig(db, {
      orgId: gym.orgId,
      slug,
      manifest: tenantManifestSchema.parse({ ...manifest, slug, currency }),
    });
  }
  const { email } = await addCoach([first, second]);
  const signedIn = (await (await login(email)).json()) as Tokens;
  expect(signedIn.me).toMatchObject({ orgName: first.name, currencyPref: 'AED' });
  return { first, signedIn };
};

const expectSameGym = async (res: Response, { first, signedIn }: SignedInWithTwoGyms) => {
  expect(res.status).toBe(200);
  const renewed = (await res.json()) as Tokens;
  expect(renewed.me).toEqual(signedIn.me);
  expect(await verifyAccessToken(renewed.accessToken, JWT_SECRET)).toMatchObject({
    orgId: first.orgId,
    outletId: first.outletId,
  });
  expect(renewed.refreshToken).not.toBe(signedIn.refreshToken);
  expect((await renew(signedIn.refreshToken)).status).toBe(401);
};

const tokenFor = async (email: string, gym: Gym): Promise<string> => {
  const res = await login(email);
  expect(res.status).toBe(200);
  const { accessToken } = (await res.json()) as { accessToken: string };
  const claims = await verifyAccessToken(accessToken, JWT_SECRET);
  if (claims === null) throw new Error('login returned an unreadable token');
  const { token } = await issueAccessToken(
    { ...claims, orgId: gym.orgId, outletId: gym.outletId },
    JWT_SECRET,
  );
  return token;
};

const call = (token: string, url: string, method = 'GET', body?: unknown) =>
  app.request(url, {
    method,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

const statuses = (token: string, clientIds: string[]) =>
  Promise.all(clientIds.map(async (id) => (await call(token, `/v1/clients/${id}`)).status));

beforeAll(async () => {
  resetManifestCache();
  resetRegistryCache();
  const pglite = drizzle(new PGlite(), { schema: s });
  await migrate(pglite, {
    migrationsFolder: path.resolve(import.meta.dirname, '../../../packages/db/migrations'),
  });
  db = pglite as unknown as Db;
  app = buildApp({
    db,
    manifest,
    env: { JWT_ACCESS_SECRET: JWT_SECRET, AI_MODE: 'fallback' },
  });
});

describe('a sign-in works in one gym at a time (ADR-0029 T8a)', () => {
  it("answers with the token's gym, and after saving preferences", async () => {
    const first = await addGym('First Gym');
    const second = await addGym('Second Gym');
    const { email, clientIds } = await addCoach([first, second]);
    const inFirst = await tokenFor(email, first);
    const inSecond = await tokenFor(email, second);

    expect(await statuses(inFirst, clientIds)).toEqual([200, 404]);
    expect(await statuses(inSecond, clientIds)).toEqual([404, 200]);
    for (const [token, gym] of [
      [inFirst, first],
      [inSecond, second],
    ] as const) {
      expect(await (await call(token, '/v1/me')).json()).toMatchObject({ orgName: gym.name });
      const saved = await call(token, '/v1/me', 'PATCH', { defaultCountry: 'PK' });
      expect(saved.status).toBe(200);
      expect(await saved.json()).toMatchObject({ orgName: gym.name });
    }
  });

  it('answers 401 for a gym whose membership ended, and signs in to the other gym', async () => {
    const left = await addGym('Left Gym');
    const kept = await addGym('Kept Gym');
    const { userId, email, clientIds } = await addCoach([left, kept]);
    const token = await tokenFor(email, left);
    expect((await call(token, '/v1/me')).status).toBe(200);

    await db
      .update(s.memberships)
      .set({ revokedAt: nowIso() })
      .where(and(eq(s.memberships.userId, userId), eq(s.memberships.orgId, left.orgId)));

    const refused = await call(token, '/v1/me');
    expect(refused.status).toBe(401);
    expect(await refused.json()).toMatchObject({ code: 'AUTH_REQUIRED' });

    const again = (await (await login(email)).json()) as { accessToken: string };
    expect(await statuses(again.accessToken, clientIds)).toEqual([404, 200]);
  });

  it('answers 401 for a deleted gym, to a signed-in coach and at the next sign-in', async () => {
    const gym = await addGym('Closed Gym');
    const { email } = await addCoach([gym]);
    const token = await tokenFor(email, gym);
    expect((await call(token, '/v1/me')).status).toBe(200);

    await db
      .update(s.organizations)
      .set({ deletedAt: nowIso() })
      .where(eq(s.organizations.id, gym.orgId));

    expect((await call(token, '/v1/me')).status).toBe(401);
    const res = await login(email);
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ code: 'INVALID_CREDENTIALS' });
  });

  it('keeps the gym of the sign-in when a coach of two gyms renews', async () => {
    const coach = await signInWithTwoGyms();
    await expectSameGym(await renew(coach.signedIn.refreshToken), coach);
  });

  it.each(['memberships', 'tenant_configs'])(
    'keeps the gym of the sign-in when a renewal is sent again after %s could not be read',
    async (table) => {
      const coach = await signInWithTwoGyms();
      resetRegistryCache();
      const away = sql.identifier(`${table}_away`);
      await db.execute(sql`alter table ${sql.identifier(table)} rename to ${away}`);
      try {
        expect((await renew(coach.signedIn.refreshToken)).status).toBe(500);
      } finally {
        await db.execute(sql`alter table ${away} rename to ${sql.identifier(table)}`);
      }
      await expectSameGym(await renew(coach.signedIn.refreshToken), coach);
    },
  );

  it('keeps a coach in one gym working as before', async () => {
    const gym = await addGym('Only Gym');
    const { email, clientIds } = await addCoach([gym]);
    const res = await login(email);
    const { accessToken, me } = (await res.json()) as { accessToken: string; me: unknown };
    expect(me).toMatchObject({ orgName: 'Only Gym', roles: ['COACH'] });
    expect(await (await call(accessToken, '/v1/me')).json()).toEqual(me);
    expect(await statuses(accessToken, clientIds)).toEqual([200]);
  });
});
