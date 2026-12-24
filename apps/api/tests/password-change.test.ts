import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { inspect } from 'node:util';
import { PGlite } from '@electric-sql/pglite';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { SESSION_HINT_COOKIE, TOKEN_TRANSPORT_BODY, TOKEN_TRANSPORT_HEADER } from '@gymos/core';
import { schema as s, type Db } from '@gymos/db';
import {
  changePassword,
  createMemoryEmailSender,
  createSession,
  hashPassword,
  revokeAllSessionsForUser,
  rotateSessionByToken,
} from '@gymos/modules/identity';
import {
  resetManifestCache,
  resetRegistryCache,
  tenantManifestSchema,
} from '@gymos/modules/tenancy';
import { buildApp, type App } from '../src/app';

const manifest = tenantManifestSchema.parse(
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '../../../infra/tenants/pilot.json'), 'utf8'),
  ),
);
const PATH = '/v1/auth/password/change';
const CURRENT = randomUUID();
const NEXT = randomUUID();
const native = { [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY };

type Tokens = { accessToken: string; refreshToken: string };
type Coach = { id: string; email: string; orgId: string };

let db: Db;
let app: App;
let coach: Coach;
let other: Coach;
let currentHash = '';
const mail = createMemoryEmailSender();
const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
const errorLog = vi.spyOn(console, 'error').mockImplementation(() => undefined);

const post = async (
  route: string,
  body: unknown,
  headers: Record<string, string> = {},
): Promise<Response> =>
  await app.request(route, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });

const bearer = (tokens: Tokens) => ({ authorization: `Bearer ${tokens.accessToken}` });

const signIn = async (who: Coach, password: string): Promise<Response> =>
  await post('/v1/auth/login', { email: who.email, password }, native);

const signedIn = async (who: Coach): Promise<Tokens> => {
  const res = await signIn(who, CURRENT);
  expect(res.status).toBe(200);
  return (await res.json()) as Tokens;
};

const me = async (tokens: Tokens): Promise<number> =>
  (await app.request('/v1/me', { headers: bearer(tokens) })).status;

const change = async (
  tokens: Tokens,
  body: unknown = { currentPassword: CURRENT, newPassword: NEXT },
  headers: Record<string, string> = native,
): Promise<Response> => await post(PATH, body, { ...bearer(tokens), ...headers });

const problem = async (res: Response) =>
  (await res.json()) as {
    code: string;
    retryAfterSeconds?: number;
    errors?: { pointer: string }[];
  };

const liveSessions = async (who: Coach): Promise<number> =>
  await db.$count(s.sessions, and(eq(s.sessions.userId, who.id), isNull(s.sessions.revokedAt)));

const addCoach = async (name: string): Promise<Coach> => {
  const email = `${name}@password.local`;
  const [org] = await db.insert(s.organizations).values({ name }).returning();
  if (!org) throw new Error('org insert failed');
  const [outlet] = await db
    .insert(s.outlets)
    .values({ orgId: org.id, name, timezone: 'Asia/Karachi' })
    .returning();
  const [user] = await db.insert(s.users).values({ email, name }).returning();
  if (!outlet || !user) throw new Error('coach insert failed');
  await db
    .insert(s.memberships)
    .values({ userId: user.id, role: 'COACH', orgId: org.id, outletId: outlet.id });
  await db.insert(s.coaches).values({ userId: user.id });
  return { id: user.id, email, orgId: org.id };
};

beforeAll(async () => {
  resetManifestCache();
  resetRegistryCache();
  const pglite = drizzle(new PGlite(), { schema: s });
  await migrate(pglite, {
    migrationsFolder: path.resolve(import.meta.dirname, '../../../packages/db/migrations'),
  });
  db = pglite as unknown as Db;
  currentHash = await hashPassword(CURRENT);
  coach = await addCoach('coach-one');
  other = await addCoach('coach-two');
  app = buildApp({
    db,
    manifest,
    mail,
    env: { JWT_ACCESS_SECRET: 'a-test-jwt-access-secret-that-is-long-enough', AI_MODE: 'fallback' },
  });
  await db.execute(sql`
    create function refuse_write() returns trigger language plpgsql as
    $$ begin raise exception 'write refused'; end $$
  `);
});

beforeEach(async () => {
  await db.delete(s.sessions);
  await db.delete(s.rateLimits);
  await db.delete(s.idempotencyKeys);
  await db.update(s.users).set({ passwordHash: currentHash });
  info.mockClear();
  errorLog.mockClear();
});

afterEach(async () => {
  await db.execute(sql`drop trigger if exists refuse on sessions`);
  await db.execute(sql`drop trigger if exists refuse on users`);
});

describe('POST /v1/auth/password/change', () => {
  it('changes the password: the new one signs in, the old one does not', async () => {
    expect((await change(await signedIn(coach))).status).toBe(200);
    expect((await signIn(coach, NEXT)).status).toBe(200);
    expect((await signIn(coach, CURRENT)).status).toBe(401);
  });

  it('gives this device a new session and ends every other one, for this user only', async () => {
    const mine = await signedIn(coach);
    const elsewhere = await signedIn(coach);
    const theirs = await signedIn(other);
    const res = await change(mine);
    const fresh = (await res.json()) as Tokens;

    expect(await me(fresh)).toBe(200);
    expect(await me(mine)).toBe(401);
    expect(await me(elsewhere)).toBe(401);
    const refused = await post('/v1/auth/refresh', { refreshToken: elsewhere.refreshToken });
    expect(refused.status).toBe(401);
    expect(await liveSessions(coach)).toBe(1);
    expect(await me(theirs)).toBe(200);
    expect((await signIn(other, CURRENT)).status).toBe(200);
  });

  it('keeps the sign-in time, so the new session ends when the old one would have', async () => {
    const mine = await signedIn(coach);
    const [before] = await db.select().from(s.sessions).where(eq(s.sessions.userId, coach.id));
    await change(mine);
    const [after] = await db
      .select()
      .from(s.sessions)
      .where(and(eq(s.sessions.userId, coach.id), isNull(s.sessions.revokedAt)));
    expect(after?.familyId).toBe(before?.familyId);
    const drift = Date.parse(after?.expiresAt ?? '') - Date.parse(before?.expiresAt ?? '');
    expect(Math.abs(drift)).toBeLessThan(1000);
  });

  it('sets the web cookies and returns no token in the body to web', async () => {
    const { accessToken } = await signedIn(coach);
    const res = await post(
      PATH,
      { currentPassword: CURRENT, newPassword: NEXT },
      { cookie: `gymos_access=${accessToken}`, 'sec-fetch-site': 'same-origin' },
    );
    expect(res.status).toBe(200);
    expect(Object.keys((await res.json()) as object).sort()).toEqual(['expiresIn', 'me']);
    const names = res.headers.getSetCookie().map((line) => line.split('=')[0]);
    expect(names.sort()).toEqual(['gymos_access', SESSION_HINT_COOKIE, 'gymos_refresh'].sort());
  });

  it.each([
    ['an empty current password', { currentPassword: '', newPassword: NEXT }, '#/currentPassword'],
    ['no current password', { newPassword: NEXT }, '#/currentPassword'],
    ['a short new password', { currentPassword: CURRENT, newPassword: 'seven77' }, '#/newPassword'],
    [
      'a new password over 200',
      { currentPassword: CURRENT, newPassword: 'x'.repeat(201) },
      '#/newPassword',
    ],
    ['the same password', { currentPassword: CURRENT, newPassword: CURRENT }, '#/newPassword'],
  ])('answers %s with 422 on that field, and counts nothing', async (_label, body, pointer) => {
    const res = await change(await signedIn(coach), body);
    expect(res.status).toBe(422);
    const answer = await problem(res);
    expect(answer.code).toBe('VALIDATION_FAILED');
    expect(answer.errors?.map((e) => e.pointer)).toEqual([pointer]);
    expect(await db.$count(s.rateLimits, sql`key like 'password-change:%'`)).toBe(0);
  });

  it('answers a body that is not JSON with 422', async () => {
    const res = await app.request(PATH, {
      method: 'POST',
      headers: { ...bearer(await signedIn(coach)), 'content-type': 'application/json' },
      body: '{',
    });
    expect(res.status).toBe(422);
    expect((await problem(res)).code).toBe('VALIDATION_FAILED');
  });

  it('answers a wrong current password with 422, and changes nothing', async () => {
    const mine = await signedIn(coach);
    const res = await change(mine, { currentPassword: randomUUID(), newPassword: NEXT });
    expect(res.status).toBe(422);
    const answer = await problem(res);
    expect(answer.code).toBe('WRONG_CURRENT_PASSWORD');
    expect(answer.errors?.map((e) => e.pointer)).toEqual(['#/currentPassword']);
    expect(await me(mine)).toBe(200);
    expect((await signIn(coach, CURRENT)).status).toBe(200);
  });

  it('answers the 6th try with 429 and the wait; sign-in and other accounts are not held', async () => {
    const mine = await signedIn(coach);
    const wrong = { currentPassword: randomUUID(), newPassword: NEXT };
    for (let k = 0; k < 5; k += 1) expect((await change(mine, wrong)).status).toBe(422);
    const res = await change(mine);
    expect(res.status).toBe(429);
    const answer = await problem(res);
    expect(answer.code).toBe('RATE_LIMITED');
    expect(answer.retryAfterSeconds).toBeGreaterThan(0);
    expect(res.headers.get('retry-after')).toBe(String(answer.retryAfterSeconds));
    expect((await signIn(coach, CURRENT)).status).toBe(200);
    expect((await change(await signedIn(other))).status).toBe(200);
  });

  it('clears the count after a change', async () => {
    const mine = await signedIn(coach);
    await change(mine, { currentPassword: randomUUID(), newPassword: NEXT });
    expect((await change(mine)).status).toBe(200);
    expect(await db.$count(s.rateLimits, sql`key like 'password-change:%'`)).toBe(0);
  });

  it('answers an account with no password with 409', async () => {
    const mine = await signedIn(coach);
    await db.update(s.users).set({ passwordHash: null }).where(eq(s.users.id, coach.id));
    const res = await change(mine);
    expect(res.status).toBe(409);
    expect((await problem(res)).code).toBe('NO_PASSWORD');
  });

  it('needs a live session', async () => {
    const mine = await signedIn(coach);
    await revokeAllSessionsForUser(db, coach.id);
    for (const res of [
      await change(mine),
      await post(PATH, { currentPassword: CURRENT, newPassword: NEXT }),
    ]) {
      expect(res.status).toBe(401);
      expect((await problem(res)).code).toBe('AUTH_REQUIRED');
    }
  });

  it('refuses a request from another site', async () => {
    const res = await change(await signedIn(coach), undefined, { 'sec-fetch-site': 'cross-site' });
    expect(res.status).toBe(403);
    expect((await problem(res)).code).toBe('CROSS_SITE_BLOCKED');
  });

  it.each([
    ['change', '/v1/auth/password/change'],
    ['reset', '/v1/auth/password/reset'],
  ])('logs a %s that cannot be saved by error name and code only', async (label, route) => {
    const mine = await signedIn(coach);
    let body: Record<string, string> = { currentPassword: CURRENT, newPassword: NEXT };
    if (label === 'reset') {
      await post('/v1/auth/password/forgot', { email: coach.email });
      body = { email: coach.email, code: mail.sent.at(-1)?.code ?? '', newPassword: NEXT };
    }
    await db.execute(
      sql`create trigger refuse before update on users for each row execute function refuse_write()`,
    );
    const res = await post(route, body, bearer(mine));
    expect(res.status).toBe(500);
    const { requestId } = (await res.json()) as { requestId: string };
    expect(errorLog.mock.calls).toHaveLength(1);
    expect(JSON.parse(String(errorLog.mock.calls[0]?.[0]))).toMatchObject({
      requestId,
      route,
      errors: [
        {
          name: 'DrizzleQueryError',
          query: expect.stringMatching(/^update "users" set "password_hash" = \$1/) as string,
        },
        { name: 'error', code: 'P0001', routine: 'exec_stmt_raise' },
      ],
    });
    expect(inspect(errorLog.mock.calls, { depth: Infinity, showHidden: true })).not.toContain(
      'scrypt$',
    );
  });

  it('answers 500 and changes nothing when a step cannot be saved', async () => {
    const mine = await signedIn(coach);
    await db.execute(
      sql`create trigger refuse before insert on sessions for each row execute function refuse_write()`,
    );
    const res = await change(mine);
    await db.execute(sql`drop trigger refuse on sessions`);
    expect(res.status).toBe(500);
    expect((await problem(res)).code).toBe('INTERNAL');
    expect(await me(mine)).toBe(200);
    expect((await signIn(coach, CURRENT)).status).toBe(200);
  });

  it('stores nothing for an Idempotency-Key, whatever the answer', async () => {
    const mine = await signedIn(coach);
    const headers = { ...native, 'idempotency-key': randomUUID() };
    await change(mine, { currentPassword: randomUUID(), newPassword: NEXT }, headers);
    expect((await change(mine, undefined, headers)).status).toBe(200);
    expect(await db.$count(s.idempotencyKeys)).toBe(0);
  });

  it('writes one log line per attempt, with no password, token or email', async () => {
    const mine = await signedIn(coach);
    await change(mine, { currentPassword: randomUUID(), newPassword: NEXT });
    const fresh = (await (await change(mine)).json()) as Tokens;
    const lines = info.mock.calls.map(([line]) => String(line));
    expect(lines.map((line) => JSON.parse(line) as unknown)).toEqual([
      {
        event: 'password_change',
        outcome: 'wrong_current',
        userId: coach.id,
        requestId: expect.any(String) as string,
      },
      {
        event: 'password_change',
        outcome: 'changed',
        userId: coach.id,
        requestId: expect.any(String) as string,
        sessionsEnded: 1,
      },
    ]);
    for (const value of [CURRENT, NEXT, coach.email, fresh.accessToken, fresh.refreshToken]) {
      expect(lines.join('\n')).not.toContain(value);
    }
  });
});

describe('changePassword and this device', () => {
  const input = () => ({
    userId: coach.id,
    orgId: coach.orgId,
    currentPassword: CURRENT,
    newPassword: NEXT,
  });

  it('carries on when this device renewed its session a moment earlier', async () => {
    const mine = await createSession(db, coach.id, coach.orgId);
    await rotateSessionByToken(db, mine.refreshToken);
    const result = await changePassword(db, { ...input(), sessionId: mine.sessionId });
    expect(result.ok).toBe(true);
    expect(await liveSessions(coach)).toBe(1);
  });

  it.each([
    ['ended', () => coach],
    ['belongs to another user', () => other],
  ])('opens no session and changes nothing when the session %s', async (label, owner) => {
    const { id, orgId } = owner();
    const mine = await createSession(db, id, orgId);
    if (label === 'ended') await revokeAllSessionsForUser(db, coach.id);
    await expect(changePassword(db, { ...input(), sessionId: mine.sessionId })).resolves.toEqual({
      ok: false,
      error: { reason: 'SESSION_ENDED' },
    });
    expect(await liveSessions(coach)).toBe(0);
    expect((await signIn(coach, CURRENT)).status).toBe(200);
  });
});
