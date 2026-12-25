import { eq } from 'drizzle-orm';
import { DateTime } from 'luxon';
import { type AdjustmentRecommendation, type VerdictReason } from '@gymos/core/nutrition';
import { schema as s, toStrictIso, type Db } from '@gymos/db';
import { listPlans } from '../nutrition/plans';
import { listCheckIns } from './checkins';
import { listGoals } from './goals';
import { outletDayOf, outletToday } from './outlet-day';
import { listVitals } from './vitals';

/** Check-ins and vitals entries the series reads, each the newest first. */
export const PROGRESS_LIMIT = 1000;

type GoalRow = typeof s.clientGoals.$inferSelect;
type VitalsRow = Awaited<ReturnType<typeof listVitals>>[number];

export type ProgressGoal = Pick<
  GoalRow,
  | 'id'
  | 'preset'
  | 'rate'
  | 'startDate'
  | 'startWeightKg'
  | 'targetWeightKg'
  | 'targetDate'
  | 'expectedWeeklyDeltaKg'
  | 'targetKcal'
  | 'initialTargets'
  | 'tdeeEstimate'
  | 'checkinWeekday'
  | 'status'
>;

export type ProgressCheckIn = {
  kind: 'CHECK_IN';
  id: string;
  goalId: string;
  /** The check-in's own day (`scheduledFor`), never the day it was submitted. */
  date: string;
  status: 'DUE' | 'COMPLETED' | 'SKIPPED';
  completedAt: string | null;
  weightKg: number | null;
  /** Weight minus the previous weighed check-in of the same goal, or the goal's start weight. */
  changeKg: number | null;
  adherenceRating: number | null;
  verdict: AdjustmentRecommendation['type'] | null;
  /** The verdict's `reasonData`; null without a verdict or for one stored before F7.8. */
  verdictReasons: VerdictReason[] | null;
  coachNotes: string | null;
};

export type ProgressVitals = Omit<
  VitalsRow,
  'clientId' | 'outletId' | 'recordedBy' | 'source' | 'createdAt' | 'recordedOn' | 'replacesId'
> & { kind: 'VITALS'; date: string };

export type ProgressPlanPublished = {
  kind: 'PLAN_PUBLISHED';
  id: string;
  version: number;
  status: 'DRAFT' | 'PUBLISHED' | 'SUPERSEDED' | 'NEEDS_REVIEW' | 'ARCHIVED';
  publishedAt: string;
  date: string;
};

export type ProgressEvent = ProgressCheckIn | ProgressVitals | ProgressPlanPublished;

export type ProgressSeries = {
  /** The client's outlet calendar day, for the Today rule and overdue check-ins. */
  today: string;
  goal: ProgressGoal | null;
  /** Oldest first; on one day, plan publishes, then readings as measured and saved, then check-ins without one. */
  events: ProgressEvent[];
};

const goalOf = (row: GoalRow): ProgressGoal => ({
  id: row.id,
  preset: row.preset,
  rate: row.rate,
  startDate: row.startDate,
  startWeightKg: row.startWeightKg,
  targetWeightKg: row.targetWeightKg,
  targetDate: row.targetDate,
  expectedWeeklyDeltaKg: row.expectedWeeklyDeltaKg,
  targetKcal: row.targetKcal,
  initialTargets: row.initialTargets,
  tdeeEstimate: row.tdeeEstimate,
  checkinWeekday: row.checkinWeekday,
  status: row.status,
});

const round2 = (kg: number): number => Math.round(kg * 100) / 100;

/** A weight and the day it was taken (YYYY-MM-DD): a check-in's own day, or a goal's start. */
export type WeightPoint = { kg: number; date: string };

/**
 * Check-ins oldest first, each with its weight change (ProgressCheckIn.changeKg): weight minus
 * the previous weighed check-in of the same goal, or the goal's start weight for the first, and
 * the day that earlier weight was taken (`since`). Both null when there is nothing to compare.
 */
export const weightChanges = (
  rows: readonly { goalId: string; scheduledFor: string; weightKg: number | null }[],
  goalStarts: ReadonlyMap<string, WeightPoint>,
): { changeKg: number | null; since: string | null }[] => {
  const last = new Map<string, WeightPoint>();
  return rows.map((row) => {
    const previous = last.get(row.goalId) ?? goalStarts.get(row.goalId);
    if (row.weightKg !== null) last.set(row.goalId, { kg: row.weightKg, date: row.scheduledFor });
    return {
      changeKg:
        row.weightKg === null || previous === undefined ? null : round2(row.weightKg - previous.kg),
      since: previous?.date ?? null,
    };
  });
};

/**
 * One client's progress on one time axis (F7.4, S05): check-ins with weight, change and
 * adherence, the vitals entries no check-in links to (a linked entry is that check-in's weight),
 * and each plan version's last publish. Null when the client does not exist.
 */
export const getProgressSeries = async (
  db: Db,
  clientId: string,
  now: DateTime = DateTime.utc(),
): Promise<ProgressSeries | null> => {
  const [client] = await db
    .select({ timezone: s.outlets.timezone })
    .from(s.clients)
    .innerJoin(s.outlets, eq(s.outlets.id, s.clients.outletId))
    .where(eq(s.clients.id, clientId))
    .limit(1);
  if (!client) return null;
  const zone = client.timezone;

  const [checkIns, vitals, goals, plans] = await Promise.all([
    listCheckIns(db, clientId, PROGRESS_LIMIT),
    listVitals(db, clientId, PROGRESS_LIMIT),
    listGoals(db, clientId),
    listPlans(db, clientId),
  ]);

  // ponytail: past PROGRESS_LIMIT check-ins the oldest one read compares to its goal's start.
  const oldestFirst = [...checkIns].reverse();
  const changes = weightChanges(
    oldestFirst,
    new Map(goals.map((g) => [g.id, { kg: g.startWeightKg, date: g.startDate }])),
  );
  const checkInEvents = oldestFirst.map((row, i): ProgressCheckIn => {
    const verdict = row.engineOutput?.type as AdjustmentRecommendation['type'] | undefined;
    return {
      kind: 'CHECK_IN',
      id: row.id,
      goalId: row.goalId,
      date: row.scheduledFor,
      status: row.status,
      completedAt: row.completedAt === null ? null : toStrictIso(row.completedAt),
      weightKg: row.weightKg,
      changeKg: changes[i]?.changeKg ?? null,
      adherenceRating: row.adherenceRating,
      verdict: verdict ?? null,
      verdictReasons: (row.engineOutput?.reasonData as VerdictReason[] | undefined) ?? null,
      coachNotes: row.coachNotes,
    };
  });

  const linked = new Set(checkIns.flatMap((row) => (row.vitalsId === null ? [] : [row.vitalsId])));
  const vitalsEvents = vitals
    .filter((row) => !linked.has(row.id))
    .map(
      ({
        clientId: _client,
        outletId: _outlet,
        recordedBy: _by,
        source: _source,
        createdAt: _created,
        replacesId: _replaces,
        recordedOn,
        ...row
      }): ProgressVitals => ({ kind: 'VITALS', date: recordedOn, ...row }),
    );

  const planEvents = plans.flatMap((plan): ProgressPlanPublished[] =>
    plan.publishedAt === null
      ? []
      : [
          {
            kind: 'PLAN_PUBLISHED',
            id: plan.id,
            version: plan.version,
            status: plan.status,
            publishedAt: toStrictIso(plan.publishedAt),
            date: outletDayOf(plan.publishedAt, zone),
          },
        ],
  );

  const newestFirst = new Map(vitals.map((row, i) => [row.id, i]));
  const readingOf = new Map(checkIns.map((row) => [row.id, row.vitalsId]));
  const place = ({ kind, id }: ProgressEvent): number =>
    kind === 'PLAN_PUBLISHED' ? vitals.length : (newestFirst.get(readingOf.get(id) ?? id) ?? -1);

  const events: ProgressEvent[] = [...checkInEvents, ...vitalsEvents, ...planEvents].sort(
    (a, b) => a.date.localeCompare(b.date) || place(b) - place(a) || a.id.localeCompare(b.id),
  );

  const active = goals.find((g) => g.status === 'ACTIVE');
  return {
    today: outletToday(now)(zone),
    goal: active === undefined ? null : goalOf(active),
    events,
  };
};
