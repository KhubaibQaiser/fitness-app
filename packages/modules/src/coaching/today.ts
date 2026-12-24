import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, lte, sql } from 'drizzle-orm';
import { DateTime } from 'luxon';
import { type ReligiousCode } from '@gymos/core/nutrition';
import { type Action } from '@gymos/core/rbac';
import { dbTimestampToMillis, iso, isoDate, schema as s, toStrictIso, type Db } from '@gymos/db';
import { getPlanWithItems, planRestrictionCheck } from '../nutrition/plans';
import { attentionStatus } from './attention';
import { type ClientScope } from './client-scope';
import { listIntakeDrafts, type IntakeDraftSummary } from './intake-drafts';
import { daysBetween, outletDayOf, outletToday } from './outlet-day';
import { weightChanges, type WeightPoint } from './progress';

/** Why a client is in the queue, as data: the UI phrases it ("Check-in 10 days overdue"). */
export type TodayReason =
  | { kind: 'RED_FLAG'; since: string }
  | { kind: 'PLAN_NEEDS_REVIEW'; planId: string; planVersion: number }
  | { kind: 'CHECKIN_OVERDUE'; checkInId: string; scheduledFor: string; daysOverdue: number }
  | { kind: 'CHECKIN_DUE'; checkInId: string; scheduledFor: string }
  | { kind: 'DRAFT_AWAITING_PUBLISH'; planId: string; planVersion: number; madeAt: string };

/** A client's coach (F7.10); `isViewer` when it is the signed-in coach. */
export type TodayCoach = { name: string; isViewer: boolean };

/**
 * The reading behind the first flag of a red-flag check-in, as the card's figure. A weight change
 * is `ProgressCheckIn.changeKg` (negative is a loss) over the `days` since the weight it is
 * measured against.
 */
export type FlaggedReading =
  | { flag: 'BP_CRISIS' | 'BP_ELEVATED_WITH_MEDICAL'; systolic: number; diastolic: number }
  | { flag: 'RHR_SPIKE'; bpm: number }
  | { flag: 'RAPID_LOSS'; changeKg: number; days: number };

/**
 * More of a reason (F7.10), only where the role may read it elsewhere in the API: the flags of the
 * check-in that raised a red flag (`checkin.read` and `vitals.read`), and the foods that clash with
 * the client's restrictions on a blocked plan (`plan.read` and `dietary.read`). `reading` is the
 * first flag's figure, null when the check-in holds none; `moreFlags` counts the other flags.
 */
export type TodayReasonDetail =
  | {
      kind: 'RED_FLAG';
      checkInId: string;
      scheduledFor: string;
      flags: string[];
      reading: FlaggedReading | null;
      moreFlags: number;
    }
  | {
      kind: 'PLAN_NEEDS_REVIEW';
      conflicts: { foodName: string; allergen: string }[];
      ruleConflicts: { foodName: string; rule: ReligiousCode }[];
    };

/** The newest weigh-ins a card carries, for the chart and the earlier-weigh-ins well. */
export const TODAY_WEIGHTS_MAX = 8;
/** The newest coach notes a card carries. */
export const TODAY_NOTES_MAX = 3;

export type TodayWeight = { kg: number; at: string };
/** `recordedOn` is the weigh-in's day (YYYY-MM-DD) in the client's outlet. */
export type TodayWeighIn = TodayWeight & { recordedOn: string };
export type TodayNote = { id: string; body: string; createdAt: string };

export type TodayItem = {
  clientId: string;
  clientName: string;
  /** Latest weigh-in; `at` is ISO 8601 with an offset. Null when none or no vitals.read. */
  lastWeight: TodayWeight | null;
  /** The newest `TODAY_WEIGHTS_MAX` weigh-ins, oldest first. Empty when none or no vitals.read. */
  weights: TodayWeighIn[];
  /** The newest `TODAY_NOTES_MAX` notes (deleted ones left out), newest first. Empty without notes.read. */
  notes: TodayNote[];
  /** The published plan; null when there is none or no plan.read. */
  livePlan: { version: number; publishedAt: string } | null;
  reason: TodayReason;
  /** The client's active coach; null when unassigned. */
  coach: TodayCoach | null;
  /** Null for other reasons, or where the role may not read the detail. */
  detail: TodayReasonDetail | null;
};

/** This week's check-ins (Monday to Sunday in each client's outlet) that the role may read. */
export type TodayWeek = { done: number; total: number; endsOn: string };

/** A recent event for the rail; `planVersion` only on PLAN_PUBLISHED. `at` is ISO 8601. */
export type TodayActivity = {
  kind: 'PLAN_PUBLISHED' | 'CLIENT_ADDED';
  clientId: string;
  clientName: string;
  planVersion?: number;
  at: string;
  coach: TodayCoach | null;
};

/** The rail's recent activity: the newest events of the 7 days up to now, at most this many. */
export const TODAY_ACTIVITY_MAX = 5;
const ACTIVITY_DAYS = 7;

/** The client groups of the queue, in urgency order (S02). */
export type TodayClientGroups = {
  redFlags: TodayItem[];
  plansBlocked: TodayItem[];
  overdue: TodayItem[];
  dueToday: TodayItem[];
  drafts: TodayItem[];
};

/** The queue: the client groups, then the signed-in coach's own intake drafts (rulings O7). */
export type TodayGroups = TodayClientGroups & { intakeDrafts: IntakeDraftSummary[] };

export type TodayCounts = Record<keyof TodayGroups, number>;

export type TodayQueue = {
  groups: TodayGroups;
  counts: TodayCounts;
  /** The soonest check-in due after today (YYYY-MM-DD), for the all-clear state; null when none. */
  nextDueOn: string | null;
  /** Null when the role may read no client's check-ins in the scope. */
  week: TodayWeek | null;
  /** Newest first. Under `mine`, only the signed-in coach's own events. */
  activity: TodayActivity[];
};

/** The row behind the reason: a client can have several DUE check-ins (one per goal) or plans. */
const refOf = (i: TodayItem): string => {
  switch (i.reason.kind) {
    case 'RED_FLAG':
      return '';
    case 'CHECKIN_OVERDUE':
    case 'CHECKIN_DUE':
      return i.reason.checkInId;
    case 'PLAN_NEEDS_REVIEW':
    case 'DRAFT_AWAITING_PUBLISH':
      return i.reason.planId;
  }
};

/** The grant a reason's data needs, on top of `client.list` (packages/core/src/rbac/matrix.ts). */
const grantFor = (kind: TodayReason['kind']): Action => {
  switch (kind) {
    case 'RED_FLAG':
    case 'CHECKIN_OVERDUE':
    case 'CHECKIN_DUE':
      return 'checkin.read';
    case 'PLAN_NEEDS_REVIEW':
    case 'DRAFT_AWAITING_PUBLISH':
      return 'plan.read';
  }
};

const byName = (a: TodayItem, b: TodayItem) =>
  a.clientName.localeCompare(b.clientName) ||
  a.clientId.localeCompare(b.clientId) ||
  refOf(a).localeCompare(refOf(b));

const sinceOf = (i: TodayItem) => (i.reason.kind === 'RED_FLAG' ? i.reason.since : '');
const daysOf = (i: TodayItem) => (i.reason.kind === 'CHECKIN_OVERDUE' ? i.reason.daysOverdue : 0);

/** Each group in display order, whatever order the rows came in (the pulse ETag hashes it). */
export const orderTodayGroups = (groups: TodayClientGroups): TodayClientGroups => ({
  redFlags: [...groups.redFlags].sort(
    (a, b) => sinceOf(a).localeCompare(sinceOf(b)) || byName(a, b),
  ),
  plansBlocked: [...groups.plansBlocked].sort(byName),
  overdue: [...groups.overdue].sort((a, b) => daysOf(b) - daysOf(a) || byName(a, b)),
  dueToday: [...groups.dueToday].sort(byName),
  drafts: [...groups.drafts].sort(byName),
});

/** Per client, the latest completed check-in whose verdict raised the red flag (REFER_REVIEW). */
const redFlagCheckIns = async (db: Db, clientIds: string[]) =>
  clientIds.length === 0
    ? []
    : db
        .selectDistinctOn([s.checkIns.clientId], {
          id: s.checkIns.id,
          clientId: s.checkIns.clientId,
          scheduledFor: s.checkIns.scheduledFor,
          engineOutput: s.checkIns.engineOutput,
        })
        .from(s.checkIns)
        .where(
          and(
            inArray(s.checkIns.clientId, clientIds),
            eq(s.checkIns.status, 'COMPLETED'),
            sql`${s.checkIns.engineOutput}->>'type' = 'REFER_REVIEW'`,
          ),
        )
        .orderBy(s.checkIns.clientId, desc(s.checkIns.completedAt));

const flagsOf = (engineOutput: Record<string, unknown> | null): string[] => {
  const flags = engineOutput?.flags;
  return Array.isArray(flags) ? flags.filter((f): f is string => typeof f === 'string') : [];
};

/**
 * The figure of each flagged check-in's first flag (engine order: blood pressure, resting heart
 * rate, weight loss), keyed by check-in id. The weight change is `weightChanges`, the progress
 * series' own `changeKg`, with the days back to the weight it is measured against. Null where the
 * check-in holds no such reading, or its flag is not one the engine names today.
 */
const flaggedReadings = async (
  db: Db,
  flagged: { id: string; clientId: string; engineOutput: Record<string, unknown> | null }[],
): Promise<Map<string, FlaggedReading | null>> => {
  const clientIds = [...new Set(flagged.map((f) => f.clientId))];
  if (clientIds.length === 0) return new Map();
  const [rows, goals] = await Promise.all([
    db
      .select({
        id: s.checkIns.id,
        goalId: s.checkIns.goalId,
        scheduledFor: s.checkIns.scheduledFor,
        weightKg: s.vitals.weightKg,
        systolic: s.vitals.bpSystolic,
        diastolic: s.vitals.bpDiastolic,
        restingHr: s.vitals.restingHr,
      })
      .from(s.checkIns)
      .leftJoin(s.vitals, eq(s.checkIns.vitalsId, s.vitals.id))
      .where(inArray(s.checkIns.clientId, clientIds))
      .orderBy(asc(s.checkIns.scheduledFor), asc(s.checkIns.id)),
    db
      .select({
        id: s.clientGoals.id,
        startDate: s.clientGoals.startDate,
        startWeightKg: s.clientGoals.startWeightKg,
      })
      .from(s.clientGoals)
      .where(inArray(s.clientGoals.clientId, clientIds)),
  ]);
  const starts = new Map<string, WeightPoint>(
    goals.map((g) => [g.id, { kg: g.startWeightKg, date: g.startDate }]),
  );
  const changes = weightChanges(rows, starts);
  const at = new Map(rows.map((r, i) => [r.id, { row: r, change: changes[i] }]));

  return new Map(
    flagged.map((f) => {
      const found = at.get(f.id);
      const lead = flagsOf(f.engineOutput)[0];
      if (found === undefined) throw new Error(`Today: flagged check-in ${f.id} vanished mid-read`);
      const { row, change } = found;
      let reading: FlaggedReading | null = null;
      if (lead === 'BP_CRISIS' || lead === 'BP_ELEVATED_WITH_MEDICAL') {
        if (row.systolic !== null && row.diastolic !== null) {
          reading = { flag: lead, systolic: row.systolic, diastolic: row.diastolic };
        }
      } else if (lead === 'RHR_SPIKE') {
        if (row.restingHr !== null) reading = { flag: lead, bpm: row.restingHr };
      } else if (lead === 'RAPID_LOSS') {
        if (change?.changeKg != null && change.since !== null) {
          reading = {
            flag: lead,
            changeKg: change.changeKg,
            days: daysBetween(change.since, row.scheduledFor),
          };
        }
      }
      return [f.id, reading];
    }),
  );
};

/** Each client's newest weigh-ins (not replaced ones), oldest first, `TODAY_WEIGHTS_MAX` at most. */
const recentWeights = async (db: Db, clientIds: string[]) => {
  const byClient = new Map<string, TodayWeighIn[]>();
  if (clientIds.length === 0) return byClient;
  const ranked = db
    .select({
      clientId: s.vitals.clientId,
      timezone: s.outlets.timezone,
      kg: sql<number>`${s.vitals.weightKg}::float`.as('kg'),
      at: sql<string>`${s.vitals.recordedAt}`.as('at'),
      rank: sql<number>`(row_number() over (
        partition by ${s.vitals.clientId} order by ${s.vitals.recordedAt} desc, ${s.vitals.createdAt} desc, ${s.vitals.id} desc
      ))::int`.as('rank'),
    })
    .from(s.vitals)
    .innerJoin(s.clients, eq(s.clients.id, s.vitals.clientId))
    .innerJoin(s.outlets, eq(s.outlets.id, s.clients.outletId))
    .where(
      and(
        inArray(s.vitals.clientId, clientIds),
        isNotNull(s.vitals.weightKg),
        s.vitalsNotReplaced(s.vitals.id),
      ),
    )
    .as('ranked_weights');
  const rows = await db
    .select()
    .from(ranked)
    .where(lte(ranked.rank, TODAY_WEIGHTS_MAX))
    .orderBy(asc(ranked.clientId), desc(ranked.rank));
  for (const r of rows) {
    byClient.set(r.clientId, [
      ...(byClient.get(r.clientId) ?? []),
      { kg: r.kg, at: toStrictIso(r.at), recordedOn: outletDayOf(r.at, r.timezone) },
    ]);
  }
  return byClient;
};

/** Each client's newest notes that are not deleted, newest first, `TODAY_NOTES_MAX` at most. */
const recentNotes = async (db: Db, clientIds: string[]) => {
  const byClient = new Map<string, TodayNote[]>();
  if (clientIds.length === 0) return byClient;
  const ranked = db
    .select({
      id: s.coachNotes.id,
      clientId: s.coachNotes.clientId,
      body: s.coachNotes.body,
      createdAt: sql<string>`${s.coachNotes.createdAt}`.as('created_at'),
      rank: sql<number>`(row_number() over (
        partition by ${s.coachNotes.clientId} order by ${s.coachNotes.createdAt} desc, ${s.coachNotes.id} desc
      ))::int`.as('rank'),
    })
    .from(s.coachNotes)
    .where(and(inArray(s.coachNotes.clientId, clientIds), isNull(s.coachNotes.deletedAt)))
    .as('ranked_notes');
  const rows = await db
    .select()
    .from(ranked)
    .where(lte(ranked.rank, TODAY_NOTES_MAX))
    .orderBy(asc(ranked.clientId), asc(ranked.rank));
  for (const r of rows) {
    byClient.set(r.clientId, [
      ...(byClient.get(r.clientId) ?? []),
      { id: r.id, body: r.body, createdAt: toStrictIso(r.createdAt) },
    ]);
  }
  return byClient;
};

/** Each client's published plan (at most one per client, meal_plans_one_published_uq). */
const livePlans = async (db: Db, clientIds: string[]) =>
  clientIds.length === 0
    ? []
    : db
        .select({
          clientId: s.mealPlans.clientId,
          version: s.mealPlans.version,
          publishedAt: s.mealPlans.publishedAt,
        })
        .from(s.mealPlans)
        .where(and(inArray(s.mealPlans.clientId, clientIds), eq(s.mealPlans.status, 'PUBLISHED')));

/**
 * A blocked plan's foods that clash with the client's restrictions now, by publish's own check.
 * ponytail: a few reads per blocked plan, on every pulse too; batch them if blocked plans pile up.
 */
const planConflicts = async (db: Db, planId: string) => {
  const found = await getPlanWithItems(db, planId);
  if (found === null) throw new Error(`Today: blocked plan ${planId} vanished mid-read`);
  const { conflicts, ruleConflicts } = await planRestrictionCheck(db, found.plan, found.items);
  const allergenFoods = new Set(conflicts.map((c) => c.foodId));
  // One entry per food and allergen, however many meals repeat it.
  const unique = new Map(
    conflicts.map((c) => [
      `${c.foodId}:${c.allergen}`,
      { foodName: c.foodName, allergen: c.allergen },
    ]),
  );
  const rules = new Map(
    ruleConflicts
      .filter((c) => !allergenFoods.has(c.foodId))
      .map((c) => [c.foodId, { foodName: c.foodName, rule: c.rule }]),
  );
  return { conflicts: [...unique.values()], ruleConflicts: [...rules.values()] };
};

/**
 * The work queue: red flags, plans blocked for review, overdue check-ins (most days first),
 * check-ins due today, and drafts awaiting publish, for the active clients in `scope`
 * (`resolveClientScope`). "Today" is each client's outlet calendar day. Intake drafts are
 * `coachId`'s own whatever the scope, since only the coach who started one can resume it; none
 * without a coach profile.
 */
export const getTodayQueue = async (
  db: Db,
  opts: { scope: ClientScope; coachId: string | null; orgId: string; now?: DateTime },
): Promise<TodayQueue> => {
  const now = opts.now ?? DateTime.utc();
  const { scope, coachId, orgId } = opts;
  const activitySince = now.minus({ days: ACTIVITY_DAYS });
  const scopedIds = db.select({ id: s.clients.id }).from(s.clients).where(scope.where);

  // One lateral lookup per client: half the cost of two correlated subqueries at 170 clients.
  const lastWeight = db
    .select({
      // Null when the client has no weigh-in (left join).
      kg: sql<number | null>`${s.vitals.weightKg}::float`.as('kg'),
      at: sql<string | null>`${s.vitals.recordedAt}`.as('at'),
    })
    .from(s.vitals)
    .where(
      and(
        eq(s.vitals.clientId, s.clients.id),
        isNotNull(s.vitals.weightKg),
        s.vitalsNotReplaced(s.vitals.id),
      ),
    )
    .orderBy(desc(s.vitals.recordedAt), desc(s.vitals.createdAt))
    .limit(1)
    .as('last_weight');

  const [clients, dueCheckIns, plans, intakeDrafts, doneCheckIns, published] = await Promise.all([
    db
      .select({
        id: s.clients.id,
        name: s.clients.name,
        outletId: s.clients.outletId,
        orgId: s.outlets.orgId,
        userId: s.clients.userId,
        timezone: s.outlets.timezone,
        createdAt: s.clients.createdAt,
        reasons: s.clientAttention.reasons,
        lastWeightKg: lastWeight.kg,
        lastWeightAt: lastWeight.at,
        coachId: s.coachAssignments.coachId,
        coachName: s.users.name,
      })
      .from(s.clients)
      .innerJoin(s.outlets, eq(s.outlets.id, s.clients.outletId))
      .leftJoin(s.clientAttention, eq(s.clientAttention.clientId, s.clients.id))
      .leftJoinLateral(lastWeight, sql`true`)
      // At most one active assignment per client (coach_assignments_active_client_uq).
      .leftJoin(
        s.coachAssignments,
        and(eq(s.coachAssignments.clientId, s.clients.id), isNull(s.coachAssignments.unassignedAt)),
      )
      .leftJoin(s.coaches, eq(s.coaches.id, s.coachAssignments.coachId))
      .leftJoin(s.users, eq(s.users.id, s.coaches.userId))
      .where(and(scope.where, eq(s.clients.status, 'active'), isNull(s.clients.deletedAt))),
    db
      .select({
        id: s.checkIns.id,
        clientId: s.checkIns.clientId,
        scheduledFor: s.checkIns.scheduledFor,
      })
      .from(s.checkIns)
      .where(and(inArray(s.checkIns.clientId, scopedIds), eq(s.checkIns.status, 'DUE'))),
    db
      .select({
        id: s.mealPlans.id,
        clientId: s.mealPlans.clientId,
        version: s.mealPlans.version,
        status: s.mealPlans.status,
        createdAt: s.mealPlans.createdAt,
        // The outer column is written out: ${s.mealPlans.clientId} renders unqualified in this
        // one-table select, so inside the subquery it would be m.client_id compared with itself.
        isLatest: sql<boolean>`${s.mealPlans.version} = (
          select max(m.version) from meal_plans m where m.client_id = "meal_plans"."client_id"
        )`,
      })
      .from(s.mealPlans)
      .where(
        and(
          inArray(s.mealPlans.clientId, scopedIds),
          inArray(s.mealPlans.status, ['DRAFT', 'NEEDS_REVIEW']),
        ),
      ),
    coachId === null ? [] : listIntakeDrafts(db, { coachId, orgId }, now),
    db
      .select({ clientId: s.checkIns.clientId, scheduledFor: s.checkIns.scheduledFor })
      .from(s.checkIns)
      .where(
        and(
          inArray(s.checkIns.clientId, scopedIds),
          eq(s.checkIns.status, 'COMPLETED'),
          // No outlet's week starts more than 8 days back; each client's own week filters the rest.
          gte(s.checkIns.scheduledFor, isoDate(now.minus({ days: 8 }))),
        ),
      ),
    db
      .select({
        clientId: s.mealPlans.clientId,
        version: s.mealPlans.version,
        publishedAt: s.mealPlans.publishedAt,
        coachId: s.mealPlans.coachId,
        coachName: s.users.name,
      })
      .from(s.mealPlans)
      .innerJoin(s.coaches, eq(s.coaches.id, s.mealPlans.coachId))
      .innerJoin(s.users, eq(s.users.id, s.coaches.userId))
      .where(
        and(
          inArray(s.mealPlans.clientId, scopedIds),
          gte(s.mealPlans.publishedAt, iso(activitySince)),
          lte(s.mealPlans.publishedAt, iso(now)),
          // Under mine, never another coach's publish, even on the viewer's own client.
          scope.choice === 'mine' && coachId !== null
            ? eq(s.mealPlans.coachId, coachId)
            : undefined,
        ),
      ),
  ]);

  // Only active clients that pass the scope's per-row rule reach the queue.
  const byId = new Map(clients.filter(scope.includes).map((c) => [c.id, c]));
  const readable = (clientId: string, action: Action) => {
    const client = byId.get(clientId);
    return client !== undefined && scope.allows(action, client);
  };
  // Every client here passed client.list (scope.includes), so its coach's name may be shown.
  const coachOf = (id: string | null, name: string | null): TodayCoach | null =>
    id === null || name === null ? null : { name, isViewer: id === coachId };

  const flagged = clients.flatMap((c) => {
    const { reason } = attentionStatus(c.reasons ?? []);
    return reason?.code === 'RED_FLAG' ? [{ id: c.id, since: toStrictIso(reason.since) }] : [];
  });
  const blocked = plans.filter((p) => p.status === 'NEEDS_REVIEW');
  // Details are read only where the role may read them elsewhere: the check-in (GET
  // /v1/check-ins/{id}), and the plan with the client's restrictions (dietary.read). The red-flag
  // reason is health detail, so on Today it also needs vitals.read (owner's ruling, F7.10).
  // Each card carries its own history, read once for all of them. A grant is applied here, where
  // the rows are read, so a role never loads what the card would not show: weights need
  // vitals.read (as lastWeight does), notes notes.read and the live plan plan.read, the grants of
  // their own endpoints.
  const queued = new Set([
    ...dueCheckIns.map((d) => d.clientId),
    ...plans.map((p) => p.clientId),
    ...flagged.map((f) => f.id),
  ]);
  const idsAllowing = (action: Action) => [...queued].filter((id) => readable(id, action));
  const [flagCheckIns, conflicts, weightsOf, notesOf, live] = await Promise.all([
    redFlagCheckIns(
      db,
      flagged
        .filter((f) => readable(f.id, 'checkin.read') && readable(f.id, 'vitals.read'))
        .map((f) => f.id),
    ),
    Promise.all(
      blocked
        .filter((p) => readable(p.clientId, 'plan.read') && readable(p.clientId, 'dietary.read'))
        .map(async (p) => [p.id, await planConflicts(db, p.id)] as const),
    ),
    recentWeights(db, idsAllowing('vitals.read')),
    recentNotes(db, idsAllowing('notes.read')),
    livePlans(db, idsAllowing('plan.read')),
  ]);
  const readings = await flaggedReadings(db, flagCheckIns);
  const liveOf = new Map(live.map((p) => [p.clientId, p]));
  const flagCheckIn = new Map(flagCheckIns.map((c) => [c.clientId, c]));
  const conflictsOf = new Map(conflicts);

  const livePlanOf = (clientId: string) => {
    const plan = liveOf.get(clientId);
    // A published plan always has its date; a row without one is not shown as live.
    return plan === undefined || plan.publishedAt === null
      ? null
      : { version: plan.version, publishedAt: toStrictIso(plan.publishedAt) };
  };

  // Each item needs its reason's grant, and the weight needs vitals.read; what a role may not read
  // is left out, so the counts (group lengths) match what it sees.
  const item = (
    clientId: string,
    reason: TodayReason,
    detail: TodayReasonDetail | null = null,
  ): TodayItem[] => {
    const client = byId.get(clientId);
    if (client === undefined || !scope.allows(grantFor(reason.kind), client)) return [];
    return [
      {
        clientId,
        clientName: client.name,
        lastWeight:
          client.lastWeightKg === null ||
          client.lastWeightAt === null ||
          !scope.allows('vitals.read', client)
            ? null
            : { kg: client.lastWeightKg, at: toStrictIso(client.lastWeightAt) },
        weights: weightsOf.get(clientId) ?? [],
        notes: notesOf.get(clientId) ?? [],
        livePlan: livePlanOf(clientId),
        reason,
        coach: coachOf(client.coachId, client.coachName),
        detail,
      },
    ];
  };

  const todayIn = outletToday(now);

  const overdue: TodayItem[] = [];
  const dueToday: TodayItem[] = [];
  let nextDueOn: string | null = null;
  for (const due of dueCheckIns) {
    const client = byId.get(due.clientId);
    // nextDueOn comes from check-ins too, so it needs the same grant as their items.
    if (client === undefined || !scope.allows('checkin.read', client)) continue;
    const days = daysBetween(due.scheduledFor, todayIn(client.timezone));
    if (days > 0) {
      overdue.push(
        ...item(due.clientId, {
          kind: 'CHECKIN_OVERDUE',
          checkInId: due.id,
          scheduledFor: due.scheduledFor,
          daysOverdue: days,
        }),
      );
    } else if (days === 0) {
      dueToday.push(
        ...item(due.clientId, {
          kind: 'CHECKIN_DUE',
          checkInId: due.id,
          scheduledFor: due.scheduledFor,
        }),
      );
    } else if (nextDueOn === null || due.scheduledFor < nextDueOn) {
      nextDueOn = due.scheduledFor;
    }
  }

  const redFlags = flagged.flatMap(({ id, since }) => {
    const checkIn = flagCheckIn.get(id);
    const flags = flagsOf(checkIn?.engineOutput ?? null);
    return item(
      id,
      { kind: 'RED_FLAG', since },
      checkIn === undefined
        ? null
        : {
            kind: 'RED_FLAG',
            checkInId: checkIn.id,
            scheduledFor: checkIn.scheduledFor,
            flags,
            reading: readings.get(checkIn.id) ?? null,
            moreFlags: Math.max(0, flags.length - 1),
          },
    );
  });

  const plansBlocked = blocked.flatMap((p) => {
    const found = conflictsOf.get(p.id);
    return item(
      p.clientId,
      { kind: 'PLAN_NEEDS_REVIEW', planId: p.id, planVersion: p.version },
      found === undefined ? null : { kind: 'PLAN_NEEDS_REVIEW', ...found },
    );
  });
  const drafts = plans.flatMap((p) =>
    p.status === 'DRAFT' && p.isLatest
      ? item(p.clientId, {
          kind: 'DRAFT_AWAITING_PUBLISH',
          planId: p.id,
          planVersion: p.version,
          madeAt: toStrictIso(p.createdAt),
        })
      : [],
  );

  // Each client's week runs Monday to Sunday in its outlet; only check-ins the role may read count.
  const weekOf = (zone: string) => {
    const day = DateTime.fromISO(todayIn(zone), { zone: 'utc' });
    return { from: isoDate(day.startOf('week')), to: isoDate(day.endOf('week')) };
  };
  const inWeek = (row: { clientId: string; scheduledFor: string }) => {
    const client = byId.get(row.clientId);
    if (client === undefined || !scope.allows('checkin.read', client)) return false;
    const { from, to } = weekOf(client.timezone);
    return row.scheduledFor >= from && row.scheduledFor <= to;
  };
  const endsOn = [...byId.values()]
    .filter((c) => scope.allows('checkin.read', c))
    .map((c) => weekOf(c.timezone).to)
    .sort()
    .at(-1);
  const done = doneCheckIns.filter(inWeek).length;
  const week: TodayWeek | null =
    endsOn === undefined ? null : { done, total: done + dueCheckIns.filter(inWeek).length, endsOn };

  const activity: TodayActivity[] = [
    ...published.flatMap((p): TodayActivity[] => {
      const client = byId.get(p.clientId);
      return client === undefined || p.publishedAt === null || !scope.allows('plan.read', client)
        ? []
        : [
            {
              kind: 'PLAN_PUBLISHED',
              clientId: p.clientId,
              clientName: client.name,
              planVersion: p.version,
              at: toStrictIso(p.publishedAt),
              coach: coachOf(p.coachId, p.coachName),
            },
          ];
    }),
    ...[...byId.values()].flatMap((c): TodayActivity[] =>
      dbTimestampToMillis(c.createdAt) < activitySince.toMillis() ||
      dbTimestampToMillis(c.createdAt) > now.toMillis()
        ? []
        : [
            {
              kind: 'CLIENT_ADDED',
              clientId: c.id,
              clientName: c.name,
              at: toStrictIso(c.createdAt),
              coach: coachOf(c.coachId, c.coachName),
            },
          ],
    ),
  ]
    // Fully ordered, so the pulse ETag can't flap with row order.
    .sort(
      (a, b) =>
        b.at.localeCompare(a.at) ||
        a.clientId.localeCompare(b.clientId) ||
        a.kind.localeCompare(b.kind) ||
        (a.planVersion ?? 0) - (b.planVersion ?? 0),
    )
    .slice(0, TODAY_ACTIVITY_MAX);

  const groups: TodayGroups = {
    ...orderTodayGroups({ redFlags, plansBlocked, overdue, dueToday, drafts }),
    intakeDrafts,
  };
  return {
    groups,
    counts: {
      redFlags: groups.redFlags.length,
      plansBlocked: groups.plansBlocked.length,
      overdue: groups.overdue.length,
      dueToday: groups.dueToday.length,
      drafts: groups.drafts.length,
      intakeDrafts: groups.intakeDrafts.length,
    },
    nextDueOn,
    week,
    activity,
  };
};
