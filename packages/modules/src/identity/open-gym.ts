import { and, asc, desc, eq, exists, isNull, max, sql } from 'drizzle-orm';
import { schema as s, type DbOrTx } from '@gymos/db';

const liveMembership = and(isNull(s.memberships.revokedAt), isNull(s.organizations.deletedAt));

const canOpen = (db: DbOrTx) =>
  sql`(${s.memberships.outletId} is not null or ${exists(
    db
      .select({ id: s.outlets.id })
      .from(s.outlets)
      .where(and(eq(s.outlets.orgId, s.memberships.orgId), isNull(s.outlets.deletedAt))),
  )} or ${exists(
    db
      .select({ id: s.coachAssignments.id })
      .from(s.coachAssignments)
      .innerJoin(s.coaches, eq(s.coaches.id, s.coachAssignments.coachId))
      .innerJoin(s.outlets, eq(s.outlets.id, s.coachAssignments.outletId))
      .where(
        and(
          eq(s.coaches.userId, s.memberships.userId),
          isNull(s.coaches.deletedAt),
          eq(s.outlets.orgId, s.memberships.orgId),
          isNull(s.coachAssignments.unassignedAt),
        ),
      ),
  )})`;

export const sessionGymIsLive = (db: DbOrTx) =>
  exists(
    db
      .select({ id: s.memberships.id })
      .from(s.memberships)
      .innerJoin(s.organizations, eq(s.organizations.id, s.memberships.orgId))
      .where(
        and(
          eq(s.memberships.userId, s.sessions.userId),
          eq(s.memberships.orgId, s.sessions.orgId),
          liveMembership,
        ),
      ),
  );

export const findGymToOpen = async (db: DbOrTx, userId: string): Promise<string | undefined> => {
  const lastUsed = db
    .select({ orgId: s.sessions.orgId, at: max(s.sessions.createdAt).as('at') })
    .from(s.sessions)
    .where(eq(s.sessions.userId, userId))
    .groupBy(s.sessions.orgId)
    .as('last_used');
  const [gym] = await db
    .select({ orgId: s.memberships.orgId })
    .from(s.memberships)
    .innerJoin(s.organizations, eq(s.organizations.id, s.memberships.orgId))
    .leftJoin(lastUsed, eq(lastUsed.orgId, s.memberships.orgId))
    .where(and(eq(s.memberships.userId, userId), liveMembership))
    .orderBy(
      desc(canOpen(db)),
      sql`${lastUsed.at} desc nulls last`,
      asc(s.memberships.createdAt),
      asc(s.memberships.id),
    )
    .limit(1);
  return gym?.orgId;
};
