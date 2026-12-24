import { and, eq, isNull } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { schema as s, type Db, type Tx } from '@gymos/db';
import { hashPassword, verifyPassword } from './password';
import { createSession, type CreatedSession, type SessionMeta } from './sessions';
import { endLiveSessions, lockUser } from './user-lock';

export type ChangePasswordFailure = {
  reason: 'NO_PASSWORD' | 'WRONG_CURRENT_PASSWORD' | 'SESSION_ENDED';
};

export type ChangePasswordResult =
  | { ok: true; value: { session: CreatedSession; sessionsEnded: number } }
  | { ok: false; error: ChangePasswordFailure };

const callerSession = alias(s.sessions, 'caller_session');
const familyRoot = alias(s.sessions, 'family_root');

const findLiveFamily = async (tx: Tx, sessionId: string, userId: string) => {
  const [family] = await tx
    .select({ familyId: s.sessions.familyId, familyCreatedAt: familyRoot.createdAt })
    .from(s.sessions)
    .innerJoin(callerSession, eq(callerSession.familyId, s.sessions.familyId))
    .innerJoin(familyRoot, eq(familyRoot.id, s.sessions.familyId))
    .where(
      and(
        eq(callerSession.id, sessionId),
        eq(callerSession.userId, userId),
        isNull(s.sessions.revokedAt),
      ),
    )
    .limit(1);
  return family;
};

export const changePassword = async (
  db: Db,
  input: {
    userId: string;
    orgId: string;
    sessionId: string;
    currentPassword: string;
    newPassword: string;
  },
  meta: SessionMeta = {},
): Promise<ChangePasswordResult> => {
  const [user] = await db
    .select({ passwordHash: s.users.passwordHash })
    .from(s.users)
    .where(and(eq(s.users.id, input.userId), isNull(s.users.deletedAt)))
    .limit(1);
  if (user?.passwordHash == null) return { ok: false, error: { reason: 'NO_PASSWORD' } };
  const verifiedHash = user.passwordHash;
  if (!(await verifyPassword(input.currentPassword, verifiedHash))) {
    return { ok: false, error: { reason: 'WRONG_CURRENT_PASSWORD' } };
  }
  const passwordHash = await hashPassword(input.newPassword);

  return db.transaction(async (tx): Promise<ChangePasswordResult> => {
    const locked = await lockUser(tx, input.userId);
    const family = await findLiveFamily(tx, input.sessionId, input.userId);
    if (family === undefined) return { ok: false, error: { reason: 'SESSION_ENDED' } };
    if (locked?.passwordHash !== verifiedHash) {
      return { ok: false, error: { reason: 'WRONG_CURRENT_PASSWORD' } };
    }
    await tx.update(s.users).set({ passwordHash }).where(eq(s.users.id, input.userId));
    const sessionsEnded = await endLiveSessions(tx, input.userId);
    const session = await createSession(tx, input.userId, input.orgId, meta, family);
    return { ok: true, value: { session, sessionsEnded } };
  });
};
