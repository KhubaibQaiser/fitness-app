import { and, asc, eq, exists, inArray, isNull, lt, lte, min, sql } from 'drizzle-orm';
import { DateTime } from 'luxon';
import { isoDate, nowIso, schema as s, todayIsoDate, type Db, type Tx } from '@gymos/db';
import { notify } from '../notifications';
import { purgeStaleAiArtifacts } from '../nutrition';

type Overdue = { checkInId: string; clientId: string; overdueDays: number };
type DueToday = { checkInId: string; clientId: string };

/**
 * Nightly roll: every ACTIVE goal must always have exactly one upcoming DUE
 * check-in (the partial unique index enforces "at most one"; this job
 * guarantees "at least one"), overdue check-ins escalate once at +3 days, and a
 * check-in due today is noticed once (Inbox design 10.2, O260).
 */
export const rollCheckIns = (db: Db, zone: string): Promise<void> =>
  db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('checkins-roll'))`);
    await rollLocked(tx, zone);
  });

const rollLocked = async (db: Tx, zone: string): Promise<void> => {
  const activeGoals = await db
    .select({
      id: s.clientGoals.id,
      clientId: s.clientGoals.clientId,
      outletId: s.clientGoals.outletId,
      weekday: s.clientGoals.checkinWeekday,
    })
    .from(s.clientGoals)
    .where(eq(s.clientGoals.status, 'ACTIVE'));

  const overdue: Overdue[] = [];
  const dueToday: DueToday[] = [];
  const today = DateTime.now().setZone(zone).toISODate();
  for (const goal of activeGoals) {
    const [due] = await db
      .select({ id: s.checkIns.id, scheduledFor: s.checkIns.scheduledFor })
      .from(s.checkIns)
      .where(and(eq(s.checkIns.goalId, goal.id), eq(s.checkIns.status, 'DUE')))
      .limit(1);

    if (!due) {
      // Schedule the next occurrence of the goal's weekday (local to the outlet).
      let next = DateTime.now().setZone(zone).plus({ days: 1 });
      while (next.weekday % 7 !== goal.weekday) next = next.plus({ days: 1 });
      const [active] = await db
        .select({ id: s.clientGoals.id })
        .from(s.clientGoals)
        .where(and(eq(s.clientGoals.id, goal.id), eq(s.clientGoals.status, 'ACTIVE')))
        .for('share');
      if (!active) continue;
      await db.insert(s.checkIns).values({
        clientId: goal.clientId,
        outletId: goal.outletId,
        goalId: goal.id,
        scheduledFor: isoDate(next),
        status: 'DUE',
      });
      continue;
    }

    const overdueDays = Math.floor(
      DateTime.now().setZone(zone).diff(DateTime.fromISO(due.scheduledFor), 'days').days,
    );
    if (overdueDays >= 3) overdue.push({ checkInId: due.id, clientId: goal.clientId, overdueDays });
    if (due.scheduledFor === today) dueToday.push({ checkInId: due.id, clientId: goal.clientId });
  }
  await notifyCheckIns(db, 'CHECKIN_OVERDUE', overdue);
  await notifyCheckIns(db, 'CHECKIN_DUE', dueToday);
};

/**
 * Each overdue (or due today) check-in goes to the client's active assigned coach, if that coach
 * still belongs to the client's organization, or else to the org-wide admins of
 * the client's own organization.
 * Sent once per check-in and recipient, so re-runs and new recipients are safe.
 */
const notifyCheckIns = async (
  db: Tx,
  type: 'CHECKIN_OVERDUE' | 'CHECKIN_DUE',
  overdue: (Overdue | DueToday)[],
): Promise<void> => {
  if (overdue.length === 0) return;
  // ponytail: one IN list per query; past ~65k overdue check-ins a night this needs chunking.
  const clients = await db
    .select({
      id: s.clients.id,
      name: s.clients.name,
      orgId: s.outlets.orgId,
      coachUserId: s.users.id,
    })
    .from(s.clients)
    .innerJoin(s.outlets, eq(s.outlets.id, s.clients.outletId))
    .leftJoin(
      s.coachAssignments,
      and(eq(s.coachAssignments.clientId, s.clients.id), isNull(s.coachAssignments.unassignedAt)),
    )
    .leftJoin(
      s.coaches,
      and(eq(s.coaches.id, s.coachAssignments.coachId), isNull(s.coaches.deletedAt)),
    )
    .leftJoin(
      s.users,
      and(
        eq(s.users.id, s.coaches.userId),
        isNull(s.users.deletedAt),
        // The coach counts only while they still belong to the client's organization.
        exists(
          db
            .select({ id: s.memberships.id })
            .from(s.memberships)
            .where(
              and(
                eq(s.memberships.userId, s.users.id),
                eq(s.memberships.orgId, s.outlets.orgId),
                isNull(s.memberships.revokedAt),
              ),
            ),
        ),
      ),
    )
    .where(inArray(s.clients.id, [...new Set(overdue.map((o) => o.clientId))]));
  const clientById = new Map(clients.map((c) => [c.id, c]));

  const adminOrgIds = [
    ...new Set(clients.filter((c) => c.coachUserId === null).map((c) => c.orgId)),
  ];
  const admins =
    adminOrgIds.length === 0
      ? []
      : await db
          .select({ orgId: s.memberships.orgId, userId: s.memberships.userId })
          .from(s.memberships)
          .innerJoin(s.users, eq(s.users.id, s.memberships.userId))
          .where(
            and(
              inArray(s.memberships.orgId, adminOrgIds),
              eq(s.memberships.role, 'ORG_ADMIN'),
              isNull(s.memberships.outletId),
              isNull(s.memberships.revokedAt),
              isNull(s.users.deletedAt),
            ),
          );
  const adminsByOrg = new Map<string, Set<string>>();
  for (const a of admins)
    adminsByOrg.set(a.orgId, (adminsByOrg.get(a.orgId) ?? new Set()).add(a.userId));

  const checkInIdOf = sql<string>`${s.notifications.payload}->>'checkInId'`;
  const sent = await db
    .select({ checkInId: checkInIdOf, userId: s.notifications.recipientUserId })
    .from(s.notifications)
    .where(
      and(
        eq(s.notifications.type, type),
        inArray(
          checkInIdOf,
          overdue.map((o) => o.checkInId),
        ),
      ),
    );
  const alreadySent = new Set(sent.map((r) => `${r.checkInId}:${r.userId}`));

  for (const o of overdue) {
    const client = clientById.get(o.clientId);
    if (!client) throw new Error(`check-in ${o.checkInId}: client row missing`);
    const recipients =
      client.coachUserId === null
        ? [...(adminsByOrg.get(client.orgId) ?? [])]
        : [client.coachUserId];
    if (recipients.length === 0) {
      console.warn(
        `checkins-roll: ${type} check-in ${o.checkInId} not notified: no eligible assigned coach and no org-wide admin`,
      );
      continue;
    }
    for (const recipientUserId of recipients) {
      if (alreadySent.has(`${o.checkInId}:${recipientUserId}`)) continue;
      await notify(db, {
        recipientUserId,
        type,
        priority: type === 'CHECKIN_OVERDUE' ? 'HIGH' : 'NORMAL',
        payload: {
          checkInId: o.checkInId,
          clientId: o.clientId,
          clientName: client.name,
          ...('overdueDays' in o ? { overdueDays: o.overdueDays } : {}),
        },
        deepLink: `/clients/${o.clientId}/check-in`,
      });
    }
  }
};

/** Refresh the attention read model from current DUE/overdue state. */
export const refreshAttention = async (db: Db, zone: string): Promise<void> => {
  const today = todayIsoDate(zone);
  const now = nowIso();
  const due = db
    .select({ clientId: s.checkIns.clientId, scheduledFor: s.checkIns.scheduledFor })
    .from(s.checkIns)
    .where(and(eq(s.checkIns.status, 'DUE'), lte(s.checkIns.scheduledFor, today)))
    .for('share')
    .as('due');
  const overdue = sql`${min(due.scheduledFor)} < ${today}`;
  const stored = s.clientAttention.reasons;
  const kept = sql`jsonb_path_query_array(${stored}, '$[*] ? (@.code != "CHECKIN_DUE" && @.code != "CHECKIN_OVERDUE")')`;

  await db
    .insert(s.clientAttention)
    .select(
      db
        .select({
          clientId: due.clientId,
          score: sql<number>`case when ${overdue} then 80 else 60 end`.as('score'),
          reasons: sql<
            { code: string; weight: number; since: string }[]
          >`jsonb_build_array(case when ${overdue}
            then jsonb_build_object('code', 'CHECKIN_OVERDUE', 'weight', 80, 'since', ${now}::text)
            else jsonb_build_object('code', 'CHECKIN_DUE', 'weight', 60, 'since', ${now}::text)
          end)`.as('reasons'),
          computedAt: sql<string>`${now}::timestamptz`.as('computed_at'),
        })
        .from(due)
        .groupBy(due.clientId)
        .orderBy(asc(due.clientId)),
    )
    .onConflictDoUpdate({
      target: s.clientAttention.clientId,
      set: {
        score: sql`greatest(excluded.score, (select max((reason->>'weight')::int) from jsonb_array_elements(${kept}) as reason))`,
        reasons: sql`${kept} || excluded.reasons`,
        computedAt: sql`excluded.computed_at`,
      },
    });
};

/** Housekeeping: expired idempotency keys + AI retention. */
export const cleanupExpired = async (db: Db): Promise<void> => {
  await db.delete(s.idempotencyKeys).where(lt(s.idempotencyKeys.expiresAt, nowIso()));
  await purgeStaleAiArtifacts(db, 90);
};
