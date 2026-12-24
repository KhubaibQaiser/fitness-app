import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it } from 'vitest';
import { TOKEN_TRANSPORT_BODY, TOKEN_TRANSPORT_HEADER } from '@gymos/core';
import { nowIso, schema as s, type Db } from '@gymos/db';
import { createMemoryEmailSender, hashPassword } from '@gymos/modules/identity';
import {
  resetManifestCache,
  resetRegistryCache,
  tenantManifestSchema,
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

const mail = createMemoryEmailSender();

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

const login = (email: string, password: string = PASSWORD) =>
  app.request('/v1/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY },
    body: JSON.stringify({ email, password }),
  });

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
    mail,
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

type SignedIn = { accessToken: string; refreshToken: string; me: { orgName: string } };

const signIn = async (email: string, password?: string): Promise<SignedIn> => {
  const res = await login(email, password);
  expect(res.status).toBe(200);
  return (await res.json()) as SignedIn;
};

const refresh = (refreshToken: string) =>
  app.request('/v1/auth/refresh', {
    method: 'POST',
    headers: { 'content-type': 'application/json', [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY },
    body: JSON.stringify({ refreshToken }),
  });

const refreshed = async (device: SignedIn): Promise<SignedIn> => {
  const res = await refresh(device.refreshToken);
  expect(res.status).toBe(200);
  return (await res.json()) as SignedIn;
};

const sessionOf = async ({ accessToken }: SignedIn) => {
  const claims = await verifyAccessToken(accessToken, JWT_SECRET);
  if (claims === null) throw new Error('unreadable token');
  const [row] = await db.select().from(s.sessions).where(eq(s.sessions.id, claims.sid));
  if (!row) throw new Error('no session row');
  return row;
};

const moveTo = async (device: SignedIn, orgId: string | null) => {
  const { id } = await sessionOf(device);
  await db.update(s.sessions).set({ orgId }).where(eq(s.sessions.id, id));
};

const endMembership = (userId: string, gym: Gym) =>
  db
    .update(s.memberships)
    .set({ revokedAt: nowIso() })
    .where(and(eq(s.memberships.userId, userId), eq(s.memberships.orgId, gym.orgId)));

const deleteGym = (gym: Gym) =>
  db.update(s.organizations).set({ deletedAt: nowIso() }).where(eq(s.organizations.id, gym.orgId));

const closeBranch = (gym: Gym) =>
  db.update(s.outlets).set({ deletedAt: nowIso() }).where(eq(s.outlets.id, gym.outletId));

const post = (url: string, body: unknown, token?: string) =>
  app.request(url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(token === undefined ? {} : { authorization: `Bearer ${token}` }),
    },
    body: JSON.stringify(body),
  });

const twoGyms = async () => {
  const first = await addGym(`First ${randomUUID()}`);
  const second = await addGym(`Second ${randomUUID()}`);
  return { first, second, ...(await addCoach([first, second])) };
};

describe('the last gym used opens at sign-in (ADR-0029)', () => {
  it('opens the first gym joined at the first sign-in, and records it', async () => {
    const { first, email } = await twoGyms();
    const device = await signIn(email);
    expect(device.me.orgName).toBe(first.name);
    expect((await sessionOf(device)).orgId).toBe(first.orgId);
  });

  it('keeps each device in its own gym when it refreshes', async () => {
    const { first, second, email } = await twoGyms();
    const phone = await signIn(email);
    const laptop = await signIn(email);
    await moveTo(laptop, second.orgId);

    const laptopNext = await refreshed(laptop);
    const phoneNext = await refreshed(phone);
    expect(laptopNext.me.orgName).toBe(second.name);
    expect((await sessionOf(laptopNext)).orgId).toBe(second.orgId);
    expect(phoneNext.me.orgName).toBe(first.name);
    expect((await refreshed(laptopNext)).me.orgName).toBe(second.name);
  });

  it('opens the gym of the newest session, also after a sign-out', async () => {
    const { first, second, email } = await twoGyms();
    const device = await refreshed(await signIn(email));
    await moveTo(device, second.orgId);
    const out = await app.request('/v1/auth/logout', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ refreshToken: device.refreshToken }),
    });
    expect(out.status).toBe(200);

    const back = await signIn(email);
    expect(back.me.orgName).toBe(second.name);
    await moveTo(back, first.orgId);
    expect((await signIn(email)).me.orgName).toBe(first.name);
  });

  describe.each([
    ['a membership ends', (userId: string, gym: Gym) => endMembership(userId, gym)],
    ['a gym is deleted', (_userId: string, gym: Gym) => deleteGym(gym)],
  ])('when %s', (_label, end) => {
    const phoneAndLaptop = async () => {
      const { first, second, userId, email } = await twoGyms();
      const phone = await signIn(email);
      const signedIn = await signIn(email);
      await moveTo(signedIn, second.orgId);
      const laptop = await refreshed(signedIn);
      await end(userId, second);
      return { first, email, phone, laptop };
    };

    const expectSignedOut = async (res: Response) => {
      expect(res.status).toBe(401);
      expect(await res.json()).toMatchObject({ code: 'AUTH_REQUIRED' });
    };

    const expectStillIn = async (device: SignedIn, gym: Gym) => {
      expect((await call(device.accessToken, '/v1/me')).status).toBe(200);
      const next = await refreshed(device);
      expect(next.me.orgName).toBe(gym.name);
      expect((await sessionOf(next)).orgId).toBe(gym.orgId);
    };

    it('signs out only the device in that gym at a refresh', async () => {
      const { first, email, phone, laptop } = await phoneAndLaptop();
      const res = await refresh(laptop.refreshToken);
      expect(res.headers.getSetCookie().join()).toMatch(/gymos_refresh=;.*Max-Age=0/i);
      await expectSignedOut(res);
      await expectSignedOut(await refresh(laptop.refreshToken));

      await expectStillIn(phone, first);
      expect((await signIn(email)).me.orgName).toBe(first.name);
    });

    it('signs out only the device in that gym at a request', async () => {
      const { first, email, phone, laptop } = await phoneAndLaptop();
      await expectSignedOut(await call(laptop.accessToken, '/v1/me'));
      expect((await sessionOf(laptop)).revokedAt).not.toBeNull();
      await expectSignedOut(await refresh(laptop.refreshToken));

      await expectStillIn(phone, first);
      expect((await signIn(email)).me.orgName).toBe(first.name);
    });
  });

  it('opens and keeps a gym that works through its assigned clients', async () => {
    const { second, userId, email } = await twoGyms();
    await db
      .update(s.memberships)
      .set({ role: 'ORG_ADMIN', outletId: null })
      .where(eq(s.memberships.userId, userId));
    const device = await signIn(email);
    await moveTo(device, second.orgId);
    await closeBranch(second);

    const next = await refreshed(device);
    expect(next.me.orgName).toBe(second.name);
    expect((await call(next.accessToken, '/v1/me')).status).toBe(200);
    expect((await signIn(email)).me.orgName).toBe(second.name);
  });

  it('opens the gym used before it when the last of three gyms has ended', async () => {
    const { second, userId, email } = await twoGyms();
    const third = await addGym('Third Gym');
    await db
      .insert(s.memberships)
      .values({ userId, role: 'COACH', orgId: third.orgId, outletId: third.outletId });
    await moveTo(await signIn(email), second.orgId);
    const device = await signIn(email);
    await moveTo(device, third.orgId);
    await endMembership(userId, third);

    expect((await signIn(email)).me.orgName).toBe(second.name);
  });

  it('opens a gym that has no branch last', async () => {
    const { first, second, userId, email } = await twoGyms();
    await db
      .update(s.memberships)
      .set({ role: 'ORG_ADMIN', outletId: null })
      .where(eq(s.memberships.userId, userId));
    await db
      .update(s.coachAssignments)
      .set({ unassignedAt: nowIso() })
      .where(inArray(s.coachAssignments.outletId, [first.outletId, second.outletId]));
    const device = await signIn(email);
    await moveTo(device, second.orgId);
    await closeBranch(second);

    expect((await signIn(email)).me.orgName).toBe(first.name);
  });

  it('answers 401 and ends the sessions when no gym is left at a refresh', async () => {
    const { first, second, userId, email } = await twoGyms();
    const device = await signIn(email);
    await signIn(email);
    await endMembership(userId, first);
    await endMembership(userId, second);

    const res = await refresh(device.refreshToken);
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ code: 'AUTH_REQUIRED' });
    expect(res.headers.getSetCookie().join()).toMatch(/gymos_refresh=;.*Max-Age=0/i);
    const live = and(eq(s.sessions.userId, userId), isNull(s.sessions.revokedAt));
    expect(await db.$count(s.sessions, live)).toBe(0);
  });

  it('fills in a session stored without a gym at its next refresh', async () => {
    const { first, email } = await twoGyms();
    const device = await signIn(email);
    await moveTo(device, null);
    const next = await refreshed(device);
    expect(next.me.orgName).toBe(first.name);
    expect((await sessionOf(next)).orgId).toBe(first.orgId);
  });

  it('opens the last gym used after signing out everywhere', async () => {
    const { second, email } = await twoGyms();
    const device = await signIn(email);
    await moveTo(device, second.orgId);
    const inSecond = await refreshed(device);

    expect((await post('/v1/auth/logout-all', {}, inSecond.accessToken)).status).toBe(200);
    expect((await refresh(inSecond.refreshToken)).status).toBe(401);
    expect((await signIn(email)).me.orgName).toBe(second.name);
  });

  it('opens the last gym used after a password reset', async () => {
    const { second, email } = await twoGyms();
    const device = await signIn(email);
    await moveTo(device, second.orgId);
    const newPassword = randomUUID();
    await post('/v1/auth/password/forgot', { email });
    const code = mail.sent.at(-1)?.code ?? '';
    const reset = await post('/v1/auth/password/reset', { email, code, newPassword });

    expect(reset.status).toBe(200);
    expect((await refresh(device.refreshToken)).status).toBe(401);
    expect((await signIn(email, newPassword)).me.orgName).toBe(second.name);
  });

  it("keeps the device's gym when the password changes, not the last gym used", async () => {
    const { first, second, email } = await twoGyms();
    const device = await signIn(email);
    await moveTo(device, second.orgId);
    const inSecond = await refreshed(device);
    await moveTo(await signIn(email), first.orgId);
    const res = await app.request('/v1/auth/password/change', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${inSecond.accessToken}`,
        'content-type': 'application/json',
        [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY,
      },
      body: JSON.stringify({ currentPassword: PASSWORD, newPassword: randomUUID() }),
    });
    expect(res.status).toBe(200);
    const changed = (await res.json()) as SignedIn;
    expect(changed.me.orgName).toBe(second.name);
    expect((await sessionOf(changed)).orgId).toBe(second.orgId);
  });
});
