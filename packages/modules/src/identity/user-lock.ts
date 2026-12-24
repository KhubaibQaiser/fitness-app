import { and, eq, isNull } from 'drizzle-orm';
import { nowIso, schema as s, type Tx } from '@gymos/db';

export const lockUser = async (
  tx: Tx,
  userId: string,
): Promise<{ passwordHash: string | null } | undefined> => {
  const [row] = await tx
    .select({ passwordHash: s.users.passwordHash })
    .from(s.users)
    .where(and(eq(s.users.id, userId), isNull(s.users.deletedAt)))
    .for('no key update');
  return row;
};

export const endLiveSessions = async (tx: Tx, userId: string): Promise<number> => {
  const rows = await tx
    .update(s.sessions)
    .set({ revokedAt: nowIso() })
    .where(and(eq(s.sessions.userId, userId), isNull(s.sessions.revokedAt)))
    .returning({ id: s.sessions.id });
  return rows.length;
};
