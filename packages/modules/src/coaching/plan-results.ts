import { and, eq, isNotNull } from 'drizzle-orm';
import { DateTime } from 'luxon';
import { z } from 'zod';
import {
  ADAPTIVE,
  GOAL_PRESETS,
  GOAL_RATES,
  goalDeltaFraction,
  trendWeights,
  weeklyDeltaKgFromKcal,
  weeklySlope,
  type WeighIn,
} from '@gymos/core/nutrition';
import { schema as s, type Db } from '@gymos/db';
import { weeklyDeltaKgFromManifest, type TenantManifest } from '../tenancy';
import { daysBetween } from './outlet-day';
import { getProgressSeries, type ProgressSeries } from './progress';

const generationGoal = z.object({
  preset: z.enum(GOAL_PRESETS),
  rate: z.enum(GOAL_RATES),
  targets: z.object({ kcal: z.number() }),
  expectedWeeklyDeltaKg: z.number().optional(),
});

export type PlanGoal = Pick<z.infer<typeof generationGoal>, 'preset' | 'rate'> & {
  expectedWeeklyDeltaKg: number;
};

export type PlanResult = {
  planId: string;
  version: number;
  from: string;
  to: string | null;
  weeks: number;
  weeklyChangeKg: number | null;
  goal: PlanGoal | null;
  checkIns: { done: number; expected: number };
  adherence: number | null;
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
  };
};

const weeklyChangeOf = (weights: readonly { date: string; weightKg: number }[]): number | null => {
  const first = weights.at(0);
  const last = weights.at(-1);
  if (
    first === undefined ||
    last === undefined ||
    weights.length < ADAPTIVE.minWeighIns ||
    daysBetween(first.date, last.date) < ADAPTIVE.minSpanDays
  ) {
    return null;
  }
  const weighIns = weights.map(({ date, weightKg }): WeighIn => ({
    t: DateTime.fromISO(date, { zone: 'utc' }).toMillis(),
    weightKg,
  }));
  return Number(weeklySlope(trendWeights(weighIns, ADAPTIVE.emaAlpha)).toFixed(2));
};

export const planResults = (
  { today, events }: Pick<ProgressSeries, 'today' | 'events'>,
  goals: ReadonlyMap<string, PlanGoal>,
): PlanResult[] => {
  const publishes = events
    .flatMap((e) => (e.kind === 'PLAN_PUBLISHED' ? [e] : []))
    .sort((a, b) => a.publishedAt.localeCompare(b.publishedAt));
  const weights = events.flatMap((e) =>
    e.kind === 'PLAN_PUBLISHED' || e.weightKg === null
      ? []
      : [{ date: e.date, weightKg: e.weightKg }],
  );
  const completed = events.flatMap((e) =>
    e.kind === 'CHECK_IN' && e.status === 'COMPLETED' ? [e] : [],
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
      return {
        planId: plan.id,
        version: plan.version,
        from,
        to,
        weeks,
        weeklyChangeKg: weeklyChangeOf(weights.filter((w) => w.date >= from && beforeEnd(w.date))),
        goal: goals.get(plan.id) ?? null,
        checkIns: { done: checkIns.length, expected: Math.max(weeks, checkIns.length) },
        adherence:
          ratings.length === 0
            ? null
            : Number((ratings.reduce((sum, r) => sum + r, 0) / ratings.length).toFixed(1)),
      };
    })
    .reverse();
};

export const listPlanResults = async (
  db: Db,
  clientId: string,
  manifest: TenantManifest,
): Promise<PlanResult[] | null> => {
  const [series, generations] = await Promise.all([
    getProgressSeries(db, clientId),
    db
      .select({ planId: s.mealPlans.id, inputs: s.planGenerations.inputs })
      .from(s.mealPlans)
      .innerJoin(s.planGenerations, eq(s.planGenerations.id, s.mealPlans.generationId))
      .where(and(eq(s.mealPlans.clientId, clientId), isNotNull(s.mealPlans.publishedAt))),
  ]);
  if (series === null) return null;
  const goals = new Map(
    generations.flatMap(({ planId, inputs }) => {
      const goal = planGoalOf(inputs, manifest);
      return goal === null ? [] : [[planId, goal] as const];
    }),
  );
  return planResults(series, goals);
};
