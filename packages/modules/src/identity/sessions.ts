import { createHash, randomBytes } from 'node:crypto';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { DateTime } from 'luxon';
import {
  dbTimestampToMillis,
  newId,
  nowIso,
  schema as s,
  type Db,
  type DbOrTx,
  type Tx,
} from '@gymos/db';
import { findGymToOpen, sessionGymIsLive } from './open-gym';
import { endLiveSessions, lockUser } from './user-lock';

/** A session family ends this many days after sign-in, however often it refreshes (ADR-0029). */
export const SESSION_ABSOLUTE_DAYS = 30;

/** A session family ends after this many days without a refresh (ADR-0029). */
export const SESSION_IDLE_DAYS = 7;

/**
 * Window after a token is rotated during which reusing the *old* token is
 * treated as a benign race (concurrent requests, retried request, a second
 * tab) rather than theft. Reuse outside this window revokes the whole session
 * family — see `rotateSessionByToken`.
 */
export const REFRESH_REUSE_GRACE_MS = 10_000;

export type SessionMeta = {
  userAgent?: string | undefined;
  ip?: string | undefined;
};

export type CreatedSession = {
  sessionId: string;
  /** Raw refresh token — return once to the client; never log or store plaintext. */
  refreshToken: string;
  expiresAt: string;
  orgId: string;
};

const hashRefreshToken = (raw: string): string =>
  createHash('sha256').update(raw).digest('base64url');

const newRawRefreshToken = (): string => randomBytes(32).toString('base64url');

/** The family's first row (`id = familyId`); its `createdAt` is the sign-in time. */
const familyRoot = alias(s.sessions, 'family_root');

const plusDaysMillis = (timestamp: string, days: number): number =>
  DateTime.fromMillis(dbTimestampToMillis(timestamp), { zone: 'utc' }).plus({ days }).toMillis();

/**
 * When a session row stops working: its own expiry, the family's absolute end, or
 * `SESSION_IDLE_DAYS` after the row was issued (each refresh issues a new row), whichever is first.
 * The family end is checked here too, so rows issued before the caps can't outlive them.
 */
const sessionEndMillis = (row: {
  expiresAt: string;
  createdAt: string;
  familyCreatedAt: string;
}): number =>
  Math.min(
    dbTimestampToMillis(row.expiresAt),
    plusDaysMillis(row.familyCreatedAt, SESSION_ABSOLUTE_DAYS),
    plusDaysMillis(row.createdAt, SESSION_IDLE_DAYS),
  );

/**
 * Create a new refresh session. `family` ties rotated sessions together and carries the
 * family's start, so the new row expires at the family's absolute end. Omit it for a
 * brand-new login (the session becomes its own family root, starting now).
 */
export const createSession = async (
  db: DbOrTx,
  userId: string,
  orgId: string,
  meta: SessionMeta = {},
  family?: { familyId: string; familyCreatedAt: string },
): Promise<CreatedSession> => {
  const refreshToken = newRawRefreshToken();
  const start =
    family === undefined
      ? DateTime.utc()
      : DateTime.fromMillis(dbTimestampToMillis(family.familyCreatedAt), { zone: 'utc' });
  const expiresAt = start.plus({ days: SESSION_ABSOLUTE_DAYS }).toISO();
  if (typeof expiresAt !== 'string') throw new Error('failed to compute session expiry');
  const sessionId = newId();

  const [row] = await db
    .insert(s.sessions)
    .values({
      id: sessionId,
      familyId: family?.familyId ?? sessionId,
      userId,
      orgId,
      refreshTokenHash: hashRefreshToken(refreshToken),
      expiresAt,
      userAgent: meta.userAgent ?? null,
      ip: meta.ip ?? null,
      lastUsedAt: nowIso(),
    })
    .returning({ id: s.sessions.id });
  if (!row) throw new Error('session insert failed');

  return { sessionId: row.id, refreshToken, expiresAt, orgId };
};

export type RotateOutcome =
  | { kind: 'rotated'; userId: string; session: CreatedSession }
  | { kind: 'reuse-grace'; userId: string }
  | { kind: 'reuse-detected'; userId: string }
  | { kind: 'invalid' };

/**
 * Rotate a refresh token: atomically revoke it and issue a new one in the
 * same session family.
 *
 * Handles the two ways concurrent refresh calls with the *same* stale token
 * can arrive (racing requests from one client, or two tabs/devices):
 * - The revoke-if-still-live update is a single conditional `UPDATE ... WHERE
 *   revoked_at IS NULL`, so only one of N racing callers can ever win it.
 * - Losers, and anyone reusing a token rotated within `REFRESH_REUSE_GRACE_MS`,
 *   get `reuse-grace` — no new tokens, but the session family stays alive so
 *   the user isn't logged out for losing a benign race.
 * - Reuse of a token rotated *longer* ago than the grace window revokes the
 *   entire family (real reuse/theft signal) and forces re-login.
 *
 * A token past the family's absolute or idle cap is `invalid`, and the new row
 * never expires past the family's absolute end.
 */
export const rotateSessionByToken = async (
  db: Db,
  refreshToken: string,
  meta: SessionMeta = {},
): Promise<RotateOutcome> => {
  const hash = hashRefreshToken(refreshToken);
  const [owner] = await db
    .select({ userId: s.sessions.userId })
    .from(s.sessions)
    .where(eq(s.sessions.refreshTokenHash, hash))
    .limit(1);
  if (!owner) return { kind: 'invalid' };

  return db.transaction(async (tx): Promise<RotateOutcome> => {
    if ((await lockUser(tx, owner.userId)) === undefined) {
      await endLiveSessions(tx, owner.userId);
      return { kind: 'invalid' };
    }
    const now = nowIso();

    const [row] = await tx
      .select({
        sessionId: s.sessions.id,
        familyId: s.sessions.familyId,
        userId: s.sessions.userId,
        orgId: s.sessions.orgId,
        gymIsLive: sql<boolean>`${sessionGymIsLive(tx)}`,
        expiresAt: s.sessions.expiresAt,
        revokedAt: s.sessions.revokedAt,
        createdAt: s.sessions.createdAt,
        familyCreatedAt: familyRoot.createdAt,
      })
      .from(s.sessions)
      .innerJoin(familyRoot, eq(familyRoot.id, s.sessions.familyId))
      .where(eq(s.sessions.refreshTokenHash, hash))
      .limit(1);

    if (!row) return { kind: 'invalid' };
    if (sessionEndMillis(row) <= Date.now()) return { kind: 'invalid' };

    if (row.revokedAt === null) {
      const ownGym = row.gymIsLive ? row.orgId : undefined;
      const orgId = row.orgId === null ? await findGymToOpen(tx, row.userId) : ownGym;
      if (orgId == null) {
        await endSessionInEndedGym(tx, row.userId, row.sessionId);
        return { kind: 'invalid' };
      }
      const updated = await tx
        .update(s.sessions)
        .set({ revokedAt: now })
        .where(and(eq(s.sessions.id, row.sessionId), isNull(s.sessions.revokedAt)))
        .returning({ id: s.sessions.id });

      if (updated.length === 0) {
        // Lost the atomic race to revoke — a sibling request rotated it first.
        return { kind: 'reuse-grace', userId: row.userId };
      }

      const session = await createSession(tx, row.userId, orgId, meta, {
        familyId: row.familyId,
        familyCreatedAt: row.familyCreatedAt,
      });
      return { kind: 'rotated', userId: row.userId, session };
    }

    const revokedMsAgo = Date.now() - dbTimestampToMillis(row.revokedAt);
    if (revokedMsAgo <= REFRESH_REUSE_GRACE_MS) {
      const [live] = await tx
        .select({ id: s.sessions.id })
        .from(s.sessions)
        .where(and(eq(s.sessions.familyId, row.familyId), isNull(s.sessions.revokedAt)))
        .limit(1);
      return live ? { kind: 'reuse-grace', userId: row.userId } : { kind: 'invalid' };
    }

    await tx
      .update(s.sessions)
      .set({ revokedAt: now })
      .where(and(eq(s.sessions.familyId, row.familyId), isNull(s.sessions.revokedAt)));
    return { kind: 'reuse-detected', userId: row.userId };
  });
};

export const revokeSession = async (db: DbOrTx, sessionId: string): Promise<void> => {
  await db
    .update(s.sessions)
    .set({ revokedAt: nowIso() })
    .where(and(eq(s.sessions.id, sessionId), isNull(s.sessions.revokedAt)));
};

const endSessionInEndedGym = async (tx: Tx, userId: string, sessionId: string): Promise<void> => {
  if ((await findGymToOpen(tx, userId)) === undefined) await endLiveSessions(tx, userId);
  else await revokeSession(tx, sessionId);
};

export const endSessionWithoutAccess = async (
  db: Db,
  input: { userId: string; sessionId: string },
): Promise<void> =>
  db.transaction(async (tx) => {
    if ((await lockUser(tx, input.userId)) === undefined) await endLiveSessions(tx, input.userId);
    else await endSessionInEndedGym(tx, input.userId, input.sessionId);
  });

/**
 * Current-device logout: look up the presented refresh token, then revoke every
 * live row in that session family so rotated `sid`s cannot keep serving access JWTs.
 */
export const revokeSessionByRefreshToken = async (db: Db, refreshToken: string): Promise<void> => {
  const hash = hashRefreshToken(refreshToken);
  const [row] = await db
    .select({ familyId: s.sessions.familyId, userId: s.sessions.userId })
    .from(s.sessions)
    .where(eq(s.sessions.refreshTokenHash, hash))
    .limit(1);
  if (!row) return;
  await db.transaction(async (tx) => {
    await lockUser(tx, row.userId);
    await tx
      .update(s.sessions)
      .set({ revokedAt: nowIso() })
      .where(and(eq(s.sessions.familyId, row.familyId), isNull(s.sessions.revokedAt)));
  });
};

/**
 * Access JWT is accepted only while this session row is live (inside the family's
 * absolute and idle caps) and belongs to `userId`.
 * Signature validity is not enough — logout must take effect before JWT expiry.
 */
export const isSessionActive = async (
  db: Db,
  input: { sessionId: string; userId: string },
): Promise<boolean> => {
  const [row] = await db
    .select({
      userId: s.sessions.userId,
      revokedAt: s.sessions.revokedAt,
      expiresAt: s.sessions.expiresAt,
      createdAt: s.sessions.createdAt,
      familyCreatedAt: familyRoot.createdAt,
    })
    .from(s.sessions)
    .innerJoin(familyRoot, eq(familyRoot.id, s.sessions.familyId))
    .where(eq(s.sessions.id, input.sessionId))
    .limit(1);
  if (!row) return false;
  if (row.userId !== input.userId) return false;
  if (row.revokedAt !== null) return false;
  if (sessionEndMillis(row) <= Date.now()) return false;
  return true;
};

/** Log out everywhere — revoke all active sessions for a user. */
export const revokeAllSessionsForUser = async (db: Db, userId: string): Promise<number> =>
  db.transaction(async (tx) => {
    await lockUser(tx, userId);
    return endLiveSessions(tx, userId);
  });

export const touchSession = async (db: Db, sessionId: string): Promise<void> => {
  await db.update(s.sessions).set({ lastUsedAt: nowIso() }).where(eq(s.sessions.id, sessionId));
};
