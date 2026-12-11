import {
  computeTargets,
  MEAL_TEMPLATES,
  mealTargets,
  solveWeek,
  withinBand,
  type GoalPreset,
  type MacroTargets,
  type PhysiologyInput,
  type SolverError,
} from '@gymos/core/nutrition';
import { type Db } from '@gymos/db';
import { type TenantManifest } from '../tenancy';
import { candidatesForRestrictions } from './foods';
import { NEW_DRAFT_OPTIONS, planDrift } from './plans';

/**
 * Dev harness for the meal plan engine (S06): runs many generations as `generatePlan` does (the SQL
 * candidate pool with the goal's rankings, `solveWeek` rotating with one template day per option;
 * no client history, so no variety penalty) and measures each
 * option with `planDrift`, the exact check publish applies. Not part of the module's public API;
 * `plan-engine-bench.test.ts` runs it on the seeded catalog.
 */

export type BenchProfile = {
  readonly name: string;
  readonly preset: GoalPreset;
  readonly body: PhysiologyInput;
  /** Restriction codes, as stored on a dietary profile (`allergen:milk`, `religious:halal`). */
  readonly codes: readonly string[];
};

const MAN: PhysiologyInput = {
  sex: 'M',
  ageYears: 30,
  heightCm: 178,
  weightKg: 84,
  activity: 1.55,
};
const WOMAN: PhysiologyInput = {
  sex: 'F',
  ageYears: 34,
  heightCm: 163,
  weightKg: 62,
  activity: 1.375,
};
const LEAN_MAN: PhysiologyInput = {
  sex: 'M',
  ageYears: 24,
  heightCm: 175,
  weightKg: 66,
  activity: 1.725,
};

const NO_EGG_MILK = ['allergen:egg', 'allergen:milk'] as const;
const NO_GLUTEN_NUTS = ['allergen:wheat_gluten', 'allergen:tree_nut', 'allergen:peanut'] as const;

/** Cut, maintain and bulk, each with no exclusions and with the two exclusion sets. */
export const BENCH_PROFILES: readonly BenchProfile[] = [
  { name: 'cut', preset: 'LOSE', body: MAN, codes: [] },
  { name: 'cut, no egg or milk', preset: 'LOSE', body: MAN, codes: NO_EGG_MILK },
  { name: 'cut, no gluten or nuts', preset: 'LOSE', body: MAN, codes: NO_GLUTEN_NUTS },
  { name: 'maintain', preset: 'MAINTAIN', body: WOMAN, codes: [] },
  { name: 'maintain, no egg or milk', preset: 'MAINTAIN', body: WOMAN, codes: NO_EGG_MILK },
  { name: 'maintain, no gluten or nuts', preset: 'MAINTAIN', body: WOMAN, codes: NO_GLUTEN_NUTS },
  { name: 'bulk', preset: 'GAIN', body: LEAN_MAN, codes: [] },
  { name: 'bulk, no egg or milk', preset: 'GAIN', body: LEAN_MAN, codes: NO_EGG_MILK },
  { name: 'bulk, no gluten or nuts', preset: 'GAIN', body: LEAN_MAN, codes: NO_GLUTEN_NUTS },
];

export type BenchGrid = {
  readonly profiles: readonly BenchProfile[];
  readonly mealCounts: readonly (3 | 4 | 5)[];
  readonly seeds: readonly string[];
};

/** 9 profiles x 3 meal counts x 5 seeds = 135 generations. */
export const FULL_BENCH_GRID: BenchGrid = {
  profiles: BENCH_PROFILES,
  mealCounts: [3, 4, 5],
  seeds: ['s1', 's2', 's3', 's4', 's5'],
};

export type BenchCounts = {
  generations: number;
  failures: number;
  /** Failures by solver error code (and group, for NO_CANDIDATES). */
  failuresBy: Record<string, number>;
  options: number;
  /** kcal within `kcalTolerancePct` and every macro within `macroTolerancePct` of the meal's target. */
  optionsInBand: number;
  optionsKcalInBand: number;
  optionsProteinInBand: number;
  optionsFatInBand: number;
  optionsCarbsInBand: number;
  /** Option days (one option of every meal) whose rounded totals are in the day's band. */
  days: number;
  daysInBand: number;
  slowestMs: number;
  totalMs: number;
};

export type BenchResult = { total: BenchCounts; byProfile: Map<string, BenchCounts> };

const emptyCounts = (): BenchCounts => ({
  generations: 0,
  failures: 0,
  failuresBy: {},
  options: 0,
  optionsInBand: 0,
  optionsKcalInBand: 0,
  optionsProteinInBand: 0,
  optionsFatInBand: 0,
  optionsCarbsInBand: 0,
  days: 0,
  daysInBand: 0,
  slowestMs: 0,
  totalMs: 0,
});

/** One macro of `withinBand`, for the per-macro columns. */
const within = (value: number, target: number, pct: number): boolean =>
  withinBand(
    { kcal: value, proteinG: 0, fatG: 0, carbsG: 0 },
    { kcal: target, proteinG: 0, fatG: 0, carbsG: 0 },
    { kcalTolerancePct: pct, macroTolerancePct: pct },
  );

const failureKey = (error: SolverError): string =>
  error.code === 'NO_CANDIDATES' ? `NO_CANDIDATES:${error.group}` : error.code;

const targetsFor = (profile: BenchProfile): MacroTargets => {
  const computed = computeTargets(profile.body, profile.preset, 'STANDARD');
  if (!computed.ok) {
    throw new Error(`bench profile "${profile.name}" refused: ${computed.error.code}`);
  }
  return computed.value.targets;
};

export const runPlanEngineBench = async (
  db: Db,
  manifest: TenantManifest,
  grid: BenchGrid = FULL_BENCH_GRID,
): Promise<BenchResult> => {
  const { kcalTolerancePct, macroTolerancePct } = manifest.aiConfig;
  const total = emptyCounts();
  const byProfile = new Map<string, BenchCounts>();

  for (const profile of grid.profiles) {
    const targets = targetsFor(profile);
    const candidates = await candidatesForRestrictions(
      db,
      profile.codes.map((code) => ({ code, type: 'ALLERGY_SEVERE' })),
      manifest,
      { goalPreset: profile.preset },
    );
    const own = emptyCounts();
    byProfile.set(profile.name, own);
    const add = (apply: (c: BenchCounts) => void) => {
      apply(own);
      apply(total);
    };

    for (const mealCount of grid.mealCounts) {
      for (const seed of grid.seeds) {
        const started = performance.now();
        const solved = solveWeek(
          targets,
          candidates,
          { mealCount, kcalTolerancePct, macroTolerancePct, seed: `${profile.name}:${seed}` },
          'rotating_template',
          NEW_DRAFT_OPTIONS,
        );
        const ms = performance.now() - started;
        add((c) => {
          c.generations += 1;
          c.totalMs += ms;
          c.slowestMs = Math.max(c.slowestMs, ms);
        });
        if (!solved.ok) {
          const key = failureKey(solved.error);
          add((c) => {
            c.failures += 1;
            c.failuresBy[key] = (c.failuresBy[key] ?? 0) + 1;
          });
          continue;
        }

        // Stored the way generatePlan stores them: option n is template day n.
        const optionDays = solved.value.filter((d) => d.day <= NEW_DRAFT_OPTIONS);
        const items = optionDays.flatMap((d) =>
          d.meals.flatMap((m) =>
            m.items.map((i) => ({
              day: d.day,
              mealIndex: m.mealIndex,
              mealSlot: m.slot,
              macros: i.macros,
            })),
          ),
        );
        const goals = mealTargets(MEAL_TEMPLATES[mealCount], targets);
        const drift = planDrift({ targets, mealCount }, items, {
          kcalTolerancePct,
          macroTolerancePct,
        });
        for (const option of drift.options) {
          const meal = goals[option.mealIndex];
          const kcalOk = meal !== undefined && within(option.kcal, meal.kcal, kcalTolerancePct);
          const proteinOk =
            meal !== undefined && within(option.proteinG, meal.proteinG, macroTolerancePct);
          const fatOk = meal !== undefined && within(option.fatG, meal.fatG, macroTolerancePct);
          const carbsOk =
            meal !== undefined && within(option.carbsG, meal.carbsG, macroTolerancePct);
          add((c) => {
            c.options += 1;
            if (option.inRange) c.optionsInBand += 1;
            if (kcalOk) c.optionsKcalInBand += 1;
            if (proteinOk) c.optionsProteinInBand += 1;
            if (fatOk) c.optionsFatInBand += 1;
            if (carbsOk) c.optionsCarbsInBand += 1;
          });
        }
        for (const day of optionDays) {
          const dayItems = day.meals.flatMap((m) => m.items);
          const sum = (key: 'kcal' | 'proteinG' | 'fatG' | 'carbsG') =>
            dayItems.reduce((acc, i) => acc + i.macros[key], 0);
          const ok = withinBand(
            {
              kcal: sum('kcal'),
              proteinG: sum('proteinG'),
              fatG: sum('fatG'),
              carbsG: sum('carbsG'),
            },
            targets,
            { kcalTolerancePct, macroTolerancePct },
          );
          add((c) => {
            c.days += 1;
            if (ok) c.daysInBand += 1;
          });
        }
      }
    }
  }
  return { total, byProfile };
};

const pct = (n: number, of: number): string => (of === 0 ? '-' : `${Math.round((n / of) * 100)}%`);

/** A plain-text table of a bench result, one row per profile plus the total. */
export const formatBench = (result: BenchResult): string => {
  const head = [
    'profile',
    'gens',
    'fail',
    'options',
    'full band',
    'kcal',
    'protein',
    'fat',
    'carbs',
    'days in band',
    'avg ms',
    'max ms',
  ];
  const row = (name: string, c: BenchCounts) => [
    name,
    String(c.generations),
    String(c.failures),
    String(c.options),
    `${c.optionsInBand} (${pct(c.optionsInBand, c.options)})`,
    pct(c.optionsKcalInBand, c.options),
    pct(c.optionsProteinInBand, c.options),
    pct(c.optionsFatInBand, c.options),
    pct(c.optionsCarbsInBand, c.options),
    `${c.daysInBand}/${c.days}`,
    String(Math.round(c.totalMs / Math.max(1, c.generations))),
    String(Math.round(c.slowestMs)),
  ];
  const rows = [
    head,
    ...[...result.byProfile].map(([name, c]) => row(name, c)),
    row('TOTAL', result.total),
  ];
  const widths = head.map((_, i) => Math.max(...rows.map((r) => (r[i] ?? '').length)));
  const failures = Object.entries(result.total.failuresBy)
    .map(([k, v]) => `${k}: ${v}`)
    .join(', ');
  return [
    ...rows.map((r) => r.map((cell, i) => cell.padEnd(widths[i] ?? 0)).join(' | ')),
    `failures by cause: ${failures.length > 0 ? failures : 'none'}`,
  ].join('\n');
};
