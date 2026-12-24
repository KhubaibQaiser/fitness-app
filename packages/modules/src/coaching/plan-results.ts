import { and, eq, isNotNull } from 'drizzle-orm';
import { DateTime } from 'luxon';
import { z } from 'zod';
import {
  GOAL_PRESETS,
  GOAL_RATES,
  goalDeltaFraction,
  readProgress,
  weeklyDeltaKgFromKcal,
  type ProgressReading,
  type WeighIn,
} from '@gymos/core/nutrition';
import { schema as s, type Db } from '@gymos/db';
import { weeklyDeltaKgFromManifest, type TenantManifest } from '../tenancy';
import { daysBetween, outletDayOf } from './outlet-day';
import { getProgressSeries, type ProgressCheckIn, type ProgressSeries } from './progress';

const generationGoal = z.object({
  preset: z.enum(GOAL_PRESETS),
  rate: z.enum(GOAL_RATES),
  targets: z.object({ kcal: z.number() }),
  expectedWeeklyDeltaKg: z.number().optional(),
});

export type PlanGoal = Pick<z.infer<typeof generationGoal>, 'preset' | 'rate'> & {
  expectedWeeklyDeltaKg: number;
  estimated: boolean;
};

export type PlanResult = ProgressReading & {
  planId: string;
  version: number;
  from: string;
  to: string | null;
  weeks: number;
  weeklyChangeKg: number | null;
  goal: PlanGoal | null;
  checkIns: { done: number; expected: number };
  adherence: number | null;
  weighIns: { date: string; weightKg: number }[];
  ratings: number[];
};

export const planGoalOf = (
  inputs: Record<string, unknown> | null,
  manifest: Pick<TenantManifest, 'nutrition'> | undefined,
): PlanGoal | null => {
  const parsed = generationGoal.safeParse(inputs);
  if (!parsed.success) return null;
  const { preset, rate, targets, expectedWeeklyDeltaKg } = parsed.data;
  return {
    preset,
    rate,
    expectedWeeklyDeltaKg:
      expectedWeeklyDeltaKg ??
      weeklyDeltaKgFromManifest(manifest, preset, rate) ??
      weeklyDeltaKgFromKcal(targets.kcal, targets.kcal / (1 + goalDeltaFraction(preset, rate))),
    estimated: expectedWeeklyDeltaKg === undefined,
  };
};

const weighInsOf = (weights: readonly { date: string; weightKg: number }[]): WeighIn[] =>
  weights.map(({ date, weightKg }) => ({
    t: DateTime.fromISO(date, { zone: 'utc' }).toMillis(),
    weightKg,
  }));

const checkInDay = ({ date, completedAt }: ProgressCheckIn, zone: string): string => {
  if (completedAt === null) return date;
  const doneOn = outletDayOf(completedAt, zone);
  return doneOn < date ? doneOn : date;
};

export const planResults = (
  { today, events }: Pick<ProgressSeries, 'today' | 'events'>,
  zone: string,
  goals: ReadonlyMap<string, PlanGoal>,
): PlanResult[] => {
  const publishes = events
    .flatMap((e) => (e.kind === 'PLAN_PUBLISHED' ? [e] : []))
    .sort((a, b) => a.publishedAt.localeCompare(b.publishedAt));
  const weights = events
    .flatMap((e) =>
      e.kind === 'PLAN_PUBLISHED' || e.weightKg === null
        ? []
        : [{ date: e.kind === 'CHECK_IN' ? checkInDay(e, zone) : e.date, weightKg: e.weightKg }],
    )
    .sort((a, b) => a.date.localeCompare(b.date));
  const completed = events.flatMap((e) =>
    e.kind === 'CHECK_IN' && e.status === 'COMPLETED'
      ? [{ date: checkInDay(e, zone), adherenceRating: e.adherenceRating }]
      : [],
  );

  return publishes
    .map((plan, i): PlanResult => {
      const from = plan.date;
      const to = publishes[i + 1]?.date ?? null;
      const beforeEnd = (date: string) => to === null || date <= to;
      const weeks = Math.floor(daysBetween(from, to ?? today) / 7);
      const checkIns = completed.filter((c) => c.date > from && beforeEnd(c.date));
      const ratings = checkIns.flatMap((c) =>
        c.adherenceRating === null ? [] : [c.adherenceRating],
      );
      const goal = goals.get(plan.id) ?? null;
      const weighIns = weights.filter((w) => w.date >= from && beforeEnd(w.date));
      const reading = readProgress(weighInsOf(weighIns), goal?.expectedWeeklyDeltaKg ?? null);
      return {
        planId: plan.id,
        version: plan.version,
        from,
        to,
        weeks,
        weeklyChangeKg: reading.enoughData ? (reading.progress.pace?.kgPerWeek ?? null) : null,
        ...reading,
        goal,
        checkIns: { done: checkIns.length, expected: Math.max(weeks, checkIns.length) },
        adherence:
          ratings.length === 0
            ? null
            : Number((ratings.reduce((sum, r) => sum + r, 0) / ratings.length).toFixed(1)),
        weighIns,
        ratings,
      };
    })
    .reverse();
};

export const listPlanResults = async (
  db: Db,
  clientId: string,
  manifest: TenantManifest,
): Promise<PlanResult[] | null> => {
  const [series, [outlet], generations] = await Promise.all([
    getProgressSeries(db, clientId),
    db
      .select({ timezone: s.outlets.timezone })
      .from(s.clients)
      .innerJoin(s.outlets, eq(s.outlets.id, s.clients.outletId))
      .where(eq(s.clients.id, clientId))
      .limit(1),
    db
      .select({ planId: s.mealPlans.id, inputs: s.planGenerations.inputs })
      .from(s.mealPlans)
      .innerJoin(s.planGenerations, eq(s.planGenerations.id, s.mealPlans.generationId))
      .where(and(eq(s.mealPlans.clientId, clientId), isNotNull(s.mealPlans.publishedAt))),
  ]);
  if (series === null || outlet === undefined) return null;
  const goals = new Map(
    generations.flatMap(({ planId, inputs }) => {
      const goal = planGoalOf(inputs, manifest);
      return goal === null ? [] : [[planId, goal] as const];
    }),
  );
  return planResults(series, outlet.timezone, goals);
};
