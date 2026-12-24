import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { schema as s, seed, type Db } from '@gymos/db';
import { loginWithPassword, setUserPassword } from './login';
import { createMemoryEmailSender } from './mail';
import * as passwords from './password';
import { requestPasswordReset, resetPasswordWithOtp } from './password-reset';
import {
  createSession,
  isSessionActive,
  revokeAllSessionsForUser,
  revokeSessionByRefreshToken,
  rotateSessionByToken,
} from './sessions';

vi.mock('./password', { spy: true });

const migrationsFolder = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../db/migrations',
);
const pepper = 'test-otp-pepper-at-least-32-characters!!';
const EMAIL = 'coach@pilot.local';
const PASSWORD = 'session-steps-password';
const NEW_PASSWORD = 'session-steps-new-password';

let db: Db;
let userId: string;
let orgId: string;
const statements: string[] = [];

beforeAll(async () => {
  const pglite = drizzle(new PGlite(), {
    schema: s,
    logger: { logQuery: (query) => statements.push(query) },
  });
  await migrate(pglite, { migrationsFolder });
  db = pglite as unknown as Db;
  ({ coachUserId: userId, orgId } = await seed(db));
  await db.execute(sql`
    create function refuse_write() returns trigger language plpgsql as
    $$ begin raise exception 'write refused'; end $$
  `);
});

beforeEach(async () => {
  await db.delete(s.sessions);
  await setUserPassword(db, userId, PASSWORD);
});

afterEach(async () => {
  await db.execute(sql`drop trigger if exists refuse on sessions`);
});

const liveSessions = async (): Promise<number> =>
  (
    await db
      .select({ id: s.sessions.id })
      .from(s.sessions)
      .where(and(eq(s.sessions.userId, userId), isNull(s.sessions.revokedAt)))
  ).length;

const resetCode = async (): Promise<string> => {
  const mail = createMemoryEmailSender();
  await requestPasswordReset(db, { pepper, mail }, EMAIL);
  const code = mail.sent[0]?.code;
  if (code === undefined) throw new Error('no reset code was sent');
  return code;
};

const resetTo = async (newPassword: string, code: string) =>
  resetPasswordWithOtp(db, { pepper }, { email: EMAIL, code, newPassword });

describe('session steps take turns on the user row', () => {
  it.each([
    ['a renewal', async (token: string) => rotateSessionByToken(db, token)],
    ['a sign-out', async (token: string) => revokeSessionByRefreshToken(db, token)],
    ['a sign-out of all devices', async () => revokeAllSessionsForUser(db, userId)],
    ['a sign-in', async () => loginWithPassword(db, EMAIL, PASSWORD)],
    ['a password reset', async (_token: string, code: string) => resetTo(NEW_PASSWORD, code)],
  ])('%s locks the user before it changes a session', async (_label, run) => {
    const { refreshToken } = await createSession(db, userId, orgId);
    const code = await resetCode();
    statements.length = 0;
    await run(refreshToken, code);
    const lock = statements.findIndex(
      (q) => q.includes('from "users"') && q.endsWith('for no key update'),
    );
    const change = statements.findIndex((q) => /^(update|insert into) "sessions"/.test(q));
    expect(lock).toBeGreaterThanOrEqual(0);
    expect(change).toBeGreaterThan(lock);
  });
});

describe('session steps are saved together or not at all', () => {
  it('a renewal that cannot save the new session keeps the current one', async () => {
    const { sessionId, refreshToken } = await createSession(db, userId, orgId);
    await db.execute(
      sql`create trigger refuse before insert on sessions for each row execute function refuse_write()`,
    );
    await expect(rotateSessionByToken(db, refreshToken)).rejects.toThrow();
    await expect(isSessionActive(db, { sessionId, userId })).resolves.toBe(true);
  });

  it('a reset that cannot end the sessions keeps the current password', async () => {
    await createSession(db, userId, orgId);
    const code = await resetCode();
    await db.execute(
      sql`create trigger refuse before update on sessions for each row execute function refuse_write()`,
    );
    await expect(resetTo(NEW_PASSWORD, code)).rejects.toThrow();
    await expect(loginWithPassword(db, EMAIL, PASSWORD)).resolves.toMatchObject({ ok: true });
    await expect(loginWithPassword(db, EMAIL, NEW_PASSWORD)).resolves.toMatchObject({ ok: false });
  });
});

describe('sign-in and a password reset at the same time', () => {
  it('opens a session only when the password it checked is still the current one', async () => {
    const code = await resetCode();
    const { verifyPassword } = await vi.importActual<typeof passwords>('./password');
    vi.mocked(passwords.verifyPassword).mockImplementationOnce(async (password, encoded) => {
      const valid = await verifyPassword(password, encoded);
      await resetTo(NEW_PASSWORD, code);
      return valid;
    });
    await expect(loginWithPassword(db, EMAIL, PASSWORD)).resolves.toEqual({
      ok: false,
      error: { reason: 'INVALID_CREDENTIALS' },
    });
    await expect(liveSessions()).resolves.toBe(0);
  });
});

describe('an account that was removed', () => {
  it('cannot renew a session', async () => {
    const { refreshToken } = await createSession(db, userId, orgId);
    await db
      .update(s.users)
      .set({ deletedAt: sql`now()` })
      .where(eq(s.users.id, userId));
    await expect(rotateSessionByToken(db, refreshToken)).resolves.toEqual({ kind: 'invalid' });
    await db.update(s.users).set({ deletedAt: null }).where(eq(s.users.id, userId));
  });
});

describe('the gym of a session', () => {
  it('takes no extra statement to keep at a renewal', async () => {
    const { refreshToken } = await createSession(db, userId, orgId);
    statements.length = 0;
    await expect(rotateSessionByToken(db, refreshToken)).resolves.toMatchObject({
      kind: 'rotated',
      session: { orgId },
    });
    expect(statements.map((q) => q.split(' ')[0])).toEqual([
      'select',
      'select',
      'select',
      'update',
      'insert',
    ]);
  });
});
