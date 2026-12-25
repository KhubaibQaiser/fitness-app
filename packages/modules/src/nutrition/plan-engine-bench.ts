import { isNotNull } from 'drizzle-orm';
import {
  computeTargets,
  MEAL_TEMPLATES,
  mealTargets,
  portionMacros,
  solveMeal,
  solveWeek,
  withinBand,
  type CandidateFood,
  type FoodGroup,
  type GoalPreset,
  type MacroTargets,
  type MealSlot,
  type MealTemplateEntry,
  type PhysiologyInput,
  type SolverError,
} from '@gymos/core/nutrition';
import { schema as s, type Db } from '@gymos/db';
import { type TenantManifest } from '../tenancy';
import { candidatesForRestrictions } from './foods';
import { NEW_DRAFT_OPTIONS, planDrift } from './plans';

/**
 * Dev harness for the meal plan engine (S06): runs many generations as `generatePlan` does (the SQL
 * candidate pool with the goal's rankings, `solveWeek` rotating with one template day per option;
 * no client history, so no variety penalty) and measures each
 * option with `planDrift`, the exact check publish applies. Not part of the module's public API;
 * `plan-engine-bench.test.ts` runs it on the seeded catalog.
 *
 * It also measures realism (meal-engine step 1): the portion of each food against its ceiling,
 * plate weight, plates holding two protein-group foods, and, per meal, whether the meal can reach
 * its target on its own (`solveMeal`) and the most each macro could reach at the ceilings. A
 * `CapTable` passed in memory replaces the catalog's `max_units`, so today's caps and a proposed
 * table are measured side by side with no data change. Deterministic: every search is seeded and
 * the realism report carries no timings.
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

/** Food name to its ceiling in native serving units (`servingUnits[0]`), as `foods.max_units`. */
export type CapTable = ReadonlyMap<string, number>;

/**
 * The per-meal portion ceilings the owner approved on 2026-12-09 ("Approve, and add one meat per
 * meal"), from `.agent-notes/portion-caps-proposal-2026-12-09.md`. Not applied to the seed: the
 * bench measures them before any data change.
 */
export const APPROVED_CAPS_2026_12_09: CapTable = new Map([
  ['Chicken breast (skinless, cooked)', 1.5],
  ['Beef qeema (lean, cooked)', 1],
  ['Daal masoor (cooked)', 1.5],
  ['Daal chana (cooked)', 1.5],
  ['Roti (whole wheat)', 3],
  ['White rice (cooked)', 1.5],
  ['Brown rice (cooked)', 1.5],
  ['Egg (whole, boiled)', 3],
  ['Egg scrambled', 1.5],
  ['Omelette', 1],
  ['Greek yogurt (plain)', 1],
  ['Granola yogurt bowl', 1],
  ['Bran bread', 3],
  ['Black coffee', 1],
  ['Green tea', 1],
  ['Chai with stevia', 1],
  ['Milk (full fat)', 1],
  ['Paneer', 4],
  ['Chapli kebab', 2],
  ['Tilapia fillet (cooked)', 1.5],
  ['Chicken karahi', 1],
  ['Aloo sabzi', 1.5],
  ['Bhindi masala', 1.5],
  ['Palak (cooked spinach)', 1.5],
  ['Kachumber salad', 2],
  ['Banana', 2],
  ['Apple', 1],
  ['Almonds', 1],
  ['Peanut butter', 2],
  ['Olive oil', 1.5],
  ['Desi ghee', 2],
  ['Oats (dry)', 1],
  ['Dates (khajoor)', 4],
]);

/** One food across every option the bench generated. */
export type FoodRealism = {
  readonly name: string;
  readonly group: FoodGroup;
  readonly unitName: string;
  readonly unitGrams: number;
  /** The solver's ceiling for this food in the run, in native units. */
  readonly ceilingUnits: number;
  /** `catalog`: the food's own `max_units`; `fallback`: the solver's 250 g default; `table`: the run's `CapTable`. */
  readonly ceilingFrom: 'catalog' | 'fallback' | 'table' | 'fixed';
  items: number;
  itemsAtCeiling: number;
  largestUnits: number;
  largestGrams: number;
};

/** One meal of one profile's template, across the grid's seeds. */
export type MealRealism = {
  readonly profile: string;
  readonly mealCount: 3 | 4 | 5;
  readonly mealIndex: number;
  readonly slot: MealSlot;
  readonly target: Totals;
  /** The most each total could reach: each pattern part at its best food's ceiling, foods distinct. */
  readonly reach: Totals | null;
  /** Totals whose `reach` is below the band's low edge: no plate can reach them. */
  readonly shortOf: readonly (keyof Totals)[];
  /** `solveMeal` per seed: the meal solved on its own, in band. */
  aloneTried: number;
  aloneInBand: number;
  /** On a seed with no plate in band alone: the closest plate's kcal off target, in percent (unsigned). */
  aloneWorstKcalOffPct: number | null;
  plates: number;
  platesInBand: number;
  /** Generated plates out of band, by each total outside its band and the side: `P+` over, `P-` under. */
  outOfBandOn: Record<string, number>;
  plateGrams: number[];
  items: number;
  itemsAtCeiling: number;
  platesTwoProteins: number;
};

export type RealismTotals = {
  items: number;
  itemsAtCeiling: number;
  plates: number;
  platesTwoProteins: number;
  plateGramsP50: number;
  plateGramsMax: number;
};

export type BenchResult = {
  total: BenchCounts;
  byProfile: Map<string, BenchCounts>;
  /** Catalog foods by distinct name, how many carry their own `max_units`, and the table's rows. */
  catalog: { foods: number; capped: number; rows: number };
  /** By food name, every food any profile could use. */
  foods: Map<string, FoodRealism>;
  meals: MealRealism[];
  realism: RealismTotals;
};

type Totals = { kcal: number; proteinG: number; fatG: number; carbsG: number };
const KEYS = ['kcal', 'proteinG', 'fatG', 'carbsG'] as const;
const LABEL: Record<keyof Totals, string> = { kcal: 'kcal', proteinG: 'P', fatG: 'F', carbsG: 'C' };

// Mirrors core solver.ts (`UNIT_MIN`, `UNIT_MAX`, `DEFAULT_MAX_UNITS_GRAMS`, `unitCeiling` and the
// fixed beverage serving), which core does not export; this PR changes no core file. The test
// checks no generated portion ever exceeds it.
const UNIT_MIN = 0.5;
const UNIT_MAX = 8;
const UNIT_STEP = 0.5;
const DEFAULT_MAX_UNITS_GRAMS = 250;

// Mirrors core's portion-ceiling rule (solver.ts:362-399, 442-447); follow-up: core exports
// `portionCeiling` and the bench imports it instead of this copy.
const unitOf = (food: CandidateFood) => food.servingUnits[0] ?? { name: 'g', grams: 100 };

const ceilingOf = (food: CandidateFood): number => {
  if (food.foodGroup === 'beverage') return 1;
  const unit = unitOf(food);
  const fallback = Math.round(DEFAULT_MAX_UNITS_GRAMS / unit.grams / UNIT_STEP) * UNIT_STEP;
  return Math.min(UNIT_MAX, Math.max(UNIT_MIN, food.maxUnits ?? fallback));
};

/**
 * Food ids are random UUIDs in every fresh database, and the solver breaks rank ties by id, so the
 * same seed would pick different plates from run to run. The bench gives each food a stable id
 * from its name (and its data, for the rows a name has twice), in a stable order. This works
 * around core's id tie-break (solver.ts:475): the pinned numbers are one tie order, not the only
 * valid one. Tracked in https://github.com/KhubaibQaiser/fitness-app/issues/524.
 */
const stableIds = (candidates: readonly CandidateFood[]): CandidateFood[] => {
  const content = (f: CandidateFood) => JSON.stringify({ ...f, id: '' });
  const sorted = [...candidates].sort(
    (a, b) => a.name.localeCompare(b.name) || content(a).localeCompare(content(b)),
  );
  const seen = new Map<string, number>();
  return sorted.map((f) => {
    const n = (seen.get(f.name) ?? 0) + 1;
    seen.set(f.name, n);
    return { ...f, id: `${f.name}#${n}` };
  });
};

const withCaps = (candidates: readonly CandidateFood[], caps: CapTable | undefined) =>
  caps === undefined
    ? candidates
    : candidates.map((f) => {
        const cap = caps.get(f.name);
        return cap === undefined ? f : { ...f, maxUnits: cap };
      });

/**
 * The most each total a meal could reach: every pattern part takes the first choice with
 * candidates (as `poolsFor` does) and a food at its ceiling, no food twice. An upper bound: it
 * ignores the solver's 8-food pool limit and maximizes each total on its own. `null` when a
 * required part has no candidate.
 */
const reachOf = (meal: MealTemplateEntry, candidates: readonly CandidateFood[]): Totals | null => {
  const pools: { optional: boolean; foods: { id: string; max: Totals }[] }[] = [];
  for (const part of meal.pattern) {
    let foods: CandidateFood[] = [];
    for (const choice of part.choices) {
      foods = candidates.filter(
        (f) => f.foodGroup === choice.group && f.allowedSlots.some((x) => choice.slots.includes(x)),
      );
      if (foods.length > 0) break;
    }
    if (foods.length === 0 && part.optional !== true) return null;
    pools.push({
      optional: part.optional === true,
      foods: foods.map((f) => ({
        // The solver never puts one food twice on a plate, by id or by name.
        id: f.name.trim().toLowerCase(),
        max: portionMacros(f.per100g, Number((ceilingOf(f) * unitOf(f).grams).toFixed(1))),
      })),
    });
  }
  const best = (key: keyof Totals): number => {
    let top = -Infinity;
    const walk = (i: number, used: ReadonlySet<string>, sum: number) => {
      const pool = pools[i];
      if (pool === undefined) {
        top = Math.max(top, sum);
        return;
      }
      if (pool.optional || pool.foods.length === 0) walk(i + 1, used, sum);
      for (const f of pool.foods) {
        if (!used.has(f.id)) walk(i + 1, new Set([...used, f.id]), sum + f.max[key]);
      }
    };
    walk(0, new Set(), 0);
    return Math.round(top * 10) / 10;
  };
  return {
    kcal: best('kcal'),
    proteinG: best('proteinG'),
    fatG: best('fatG'),
    carbsG: best('carbsG'),
  };
};

const median = (values: readonly number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length === 0 ? 0 : (sorted[Math.floor((sorted.length - 1) / 2)] ?? 0);
};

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
  caps?: CapTable,
): Promise<BenchResult> => {
  const { kcalTolerancePct, macroTolerancePct } = manifest.aiConfig;
  const tolerances = { kcalTolerancePct, macroTolerancePct };
  const total = emptyCounts();
  const byProfile = new Map<string, BenchCounts>();
  const foods = new Map<string, FoodRealism>();
  const meals: MealRealism[] = [];
  const plateGrams: number[] = [];
  const realism: RealismTotals = {
    items: 0,
    itemsAtCeiling: 0,
    plates: 0,
    platesTwoProteins: 0,
    plateGramsP50: 0,
    plateGramsMax: 0,
  };

  const catalogRows = await db.select({ name: s.foods.name }).from(s.foods);
  const cappedRows = await db
    .select({ name: s.foods.name })
    .from(s.foods)
    .where(isNotNull(s.foods.maxUnits));
  const catalogNames = new Set(catalogRows.map((r) => r.name));
  const unknown = [...(caps?.keys() ?? [])].filter((name) => !catalogNames.has(name));
  if (unknown.length > 0) {
    throw new Error(`cap table names foods the catalog does not have: ${unknown.join(', ')}`);
  }

  for (const [name, cap] of caps ?? []) {
    const onStep = Number.isInteger(cap / UNIT_STEP);
    if (!onStep || cap < UNIT_MIN || cap > UNIT_MAX) {
      throw new Error(
        `cap table gives ${name} a cap of ${cap} units; caps are multiples of ${UNIT_STEP} from ${UNIT_MIN} to ${UNIT_MAX}`,
      );
    }
  }

  for (const profile of grid.profiles) {
    const targets = targetsFor(profile);
    const seedCandidates = await candidatesForRestrictions(
      db,
      profile.codes.map((code) => ({ code, type: 'ALLERGY_SEVERE' })),
      manifest,
      { goalPreset: profile.preset },
    );
    const candidates = withCaps(stableIds(seedCandidates), caps);
    const byId = new Map(candidates.map((f) => [f.id, f]));
    for (const f of candidates) {
      if (foods.has(f.name)) continue;
      const unit = unitOf(f);
      foods.set(f.name, {
        name: f.name,
        group: f.foodGroup,
        unitName: unit.name,
        unitGrams: unit.grams,
        ceilingUnits: ceilingOf(f),
        ceilingFrom:
          f.foodGroup === 'beverage'
            ? 'fixed'
            : caps?.has(f.name) === true
              ? 'table'
              : f.maxUnits === undefined
                ? 'fallback'
                : 'catalog',
        items: 0,
        itemsAtCeiling: 0,
        largestUnits: 0,
        largestGrams: 0,
      });
    }
    const own = emptyCounts();
    byProfile.set(profile.name, own);
    const add = (apply: (c: BenchCounts) => void) => {
      apply(own);
      apply(total);
    };

    for (const mealCount of grid.mealCounts) {
      const template = MEAL_TEMPLATES[mealCount];
      const goals = mealTargets(template, targets);
      const mealRows = template.map((meal, mealIndex): MealRealism => {
        const target = goals[mealIndex];
        /* v8 ignore next -- @preserve unreachable: goals are built from the same template */
        if (target === undefined) throw new Error(`meal ${mealIndex} has no target`);
        const reach = reachOf(meal, candidates);
        const shortOf = KEYS.filter((k) => {
          const pct = k === 'kcal' ? kcalTolerancePct : macroTolerancePct;
          return reach === null || reach[k] < target[k] * (1 - pct / 100);
        });
        return {
          profile: profile.name,
          mealCount,
          mealIndex,
          slot: meal.slot,
          target,
          reach,
          shortOf,
          aloneTried: 0,
          aloneInBand: 0,
          aloneWorstKcalOffPct: null,
          plates: 0,
          platesInBand: 0,
          outOfBandOn: {},
          plateGrams: [],
          items: 0,
          itemsAtCeiling: 0,
          platesTwoProteins: 0,
        };
      });
      meals.push(...mealRows);

      for (const seed of grid.seeds) {
        const config = { mealCount, ...tolerances, seed: `${profile.name}:${seed}` };
        for (const row of mealRows) {
          row.aloneTried += 1;
          const alone = solveMeal(row.mealIndex, targets, candidates, config);
          if (alone.ok) {
            row.aloneInBand += 1;
            continue;
          }
          if (alone.error.code === 'NO_CANDIDATES') continue;
          row.aloneWorstKcalOffPct = Math.max(
            row.aloneWorstKcalOffPct ?? 0,
            alone.error.bestErrorPct,
          );
        }
        const started = performance.now();
        const solved = solveWeek(
          targets,
          candidates,
          config,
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
        const drift = planDrift({ targets, mealCount }, items, {
          kcalTolerancePct,
          macroTolerancePct,
        });
        const inBand = new Set(
          drift.options.filter((o) => o.inRange).map((o) => `${o.mealIndex}:${o.option}`),
        );
        for (const day of optionDays) {
          for (const meal of day.meals) {
            const row = mealRows[meal.mealIndex];
            /* v8 ignore next -- @preserve unreachable: solved meals follow the template */
            if (row === undefined) throw new Error(`meal ${meal.mealIndex} has no row`);
            // Plate weight is the food on it: a cup of tea is not plate weight.
            const grams =
              Math.round(
                meal.items.reduce(
                  (sum, i) =>
                    byId.get(i.foodId)?.foodGroup === 'beverage' ? sum : sum + i.portionGrams,
                  0,
                ) * 10,
              ) / 10;
            const proteins = meal.items.filter(
              (i) => byId.get(i.foodId)?.foodGroup === 'protein',
            ).length;
            row.plates += 1;
            row.plateGrams.push(grams);
            plateGrams.push(grams);
            realism.plates += 1;
            if (inBand.has(`${meal.mealIndex}:${day.day}`)) row.platesInBand += 1;
            if (proteins >= 2) {
              row.platesTwoProteins += 1;
              realism.platesTwoProteins += 1;
            }
            for (const item of meal.items) {
              const food = byId.get(item.foodId);
              const stats = food === undefined ? undefined : foods.get(food.name);
              if (stats === undefined) {
                throw new Error(`solved item ${item.foodName} is not a candidate food`);
              }
              const units = Math.round((item.portionGrams / stats.unitGrams) * 2) / 2;
              const atCeiling = units >= stats.ceilingUnits - 1e-9;
              stats.items += 1;
              stats.largestUnits = Math.max(stats.largestUnits, units);
              stats.largestGrams = Math.max(stats.largestGrams, item.portionGrams);
              row.items += 1;
              realism.items += 1;
              if (atCeiling) {
                stats.itemsAtCeiling += 1;
                row.itemsAtCeiling += 1;
                realism.itemsAtCeiling += 1;
              }
            }
          }
        }
        for (const option of drift.options) {
          const meal = goals[option.mealIndex];
          const kcalOk = meal !== undefined && within(option.kcal, meal.kcal, kcalTolerancePct);
          const proteinOk =
            meal !== undefined && within(option.proteinG, meal.proteinG, macroTolerancePct);
          const fatOk = meal !== undefined && within(option.fatG, meal.fatG, macroTolerancePct);
          const carbsOk =
            meal !== undefined && within(option.carbsG, meal.carbsG, macroTolerancePct);
          const row = mealRows[option.mealIndex];
          if (row !== undefined && meal !== undefined && !option.inRange) {
            const ok = { kcal: kcalOk, proteinG: proteinOk, fatG: fatOk, carbsG: carbsOk };
            for (const k of KEYS) {
              if (ok[k]) continue;
              const side = `${LABEL[k]}${option[k] > meal[k] ? '+' : '-'}`;
              row.outOfBandOn[side] = (row.outOfBandOn[side] ?? 0) + 1;
            }
          }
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
  realism.plateGramsP50 = median(plateGrams);
  realism.plateGramsMax = Math.max(0, ...plateGrams);
  return {
    total,
    byProfile,
    catalog: {
      foods: catalogNames.size,
      capped: new Set(cappedRows.map((r) => r.name)).size,
      rows: catalogRows.length,
    },
    foods,
    meals,
    realism,
  };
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
  const failures = Object.entries(result.total.failuresBy)
    .map(([k, v]) => `${k}: ${v}`)
    .join(', ');
  return [table(rows), `failures by cause: ${failures.length > 0 ? failures : 'none'}`].join('\n');
};

/** Rows padded into aligned columns; the first row is the head. */
const table = (rows: readonly (readonly string[])[]): string => {
  const widths = (rows[0] ?? []).map((_, i) => Math.max(...rows.map((r) => (r[i] ?? '').length)));
  return rows.map((r) => r.map((cell, i) => cell.padEnd(widths[i] ?? 0)).join(' | ')).join('\n');
};

const units = (n: number, unit: string): string => `${n} ${unit}`;

/**
 * Each food's ceiling and largest portion, today's run beside a capped run (both from
 * `runPlanEngineBench`). Deterministic: no timings.
 */
export const formatCaps = (today: BenchResult, capped: BenchResult): string => {
  const rows = [
    [
      'food',
      'group',
      'unit',
      'ceiling today',
      'from',
      'largest today',
      'ceiling approved',
      'largest approved',
    ],
  ];
  for (const food of [...today.foods.values()].sort((a, b) => a.name.localeCompare(b.name))) {
    const other = capped.foods.get(food.name);
    rows.push([
      food.name,
      food.group,
      `${food.unitName} (${food.unitGrams} g)`,
      `${units(food.ceilingUnits, food.unitName)} = ${Number((food.ceilingUnits * food.unitGrams).toFixed(1))} g`,
      food.ceilingFrom,
      food.items === 0 ? 'unused' : `${food.largestGrams} g`,
      other === undefined
        ? '-'
        : `${units(other.ceilingUnits, other.unitName)} = ${Number((other.ceilingUnits * other.unitGrams).toFixed(1))} g`,
      other === undefined || other.items === 0 ? 'unused' : `${other.largestGrams} g`,
    ]);
  }
  return [
    `catalog foods with their own cap: ${today.catalog.capped} of ${today.catalog.foods} (${today.catalog.rows} rows); foods the bench's profiles can use: ${today.foods.size}`,
    table(rows),
  ].join('\n');
};

const outOfBand = (on: Readonly<Record<string, number>>): string =>
  KEYS.flatMap((k) => ['+', '-'].map((side) => `${LABEL[k]}${side}`))
    .filter((key) => on[key] !== undefined)
    .map((key) => `${key} ${on[key]}`)
    .join(', ') || '-';

/**
 * `no candidates`: a required part has no food. `can't reach`: the ceilings can't hold the target at all. `no plate in band`: not one seed, alone
 * or in a generated plan, found a plate in band. `partial`: some did. `pass`: all did.
 */
export const mealVerdict = (m: MealRealism): string => {
  if (m.reach === null) return 'no candidates';
  if (m.shortOf.length > 0) return `can't reach ${m.shortOf.map((k) => LABEL[k]).join(', ')}`;
  if (m.aloneInBand === m.aloneTried && m.platesInBand === m.plates) return 'pass';
  if (m.aloneInBand === 0 && m.platesInBand === 0) return 'no plate in band';
  return 'partial';
};

/**
 * The realism report of one run: totals, then one row per profile and meal, then one row per
 * food. Deterministic: no timings.
 */
export const formatRealism = (result: BenchResult): string => {
  const r = result.realism;
  const mealRows = [
    [
      'profile',
      'meals',
      'meal',
      'target kcal',
      'reach kcal',
      'target P',
      'reach P',
      'alone in band',
      'alone kcal off',
      'plates in band',
      'out of band on',
      'median g',
      'largest g',
      'at ceiling',
      '2 proteins',
      'verdict',
    ],
    ...result.meals.map((m) => [
      m.profile,
      String(m.mealCount),
      `${m.mealIndex} ${m.slot}`,
      String(Math.round(m.target.kcal)),
      m.reach === null ? '-' : String(Math.round(m.reach.kcal)),
      String(Math.round(m.target.proteinG)),
      m.reach === null ? '-' : String(Math.round(m.reach.proteinG)),
      `${m.aloneInBand}/${m.aloneTried}`,
      m.aloneWorstKcalOffPct === null ? '-' : `${m.aloneWorstKcalOffPct}%`,
      `${m.platesInBand}/${m.plates}`,
      outOfBand(m.outOfBandOn),
      String(median(m.plateGrams)),
      String(Math.max(0, ...m.plateGrams)),
      `${m.itemsAtCeiling}/${m.items}`,
      String(m.platesTwoProteins),
      mealVerdict(m),
    ]),
  ];
  const foodRows = [
    ['food', 'ceiling', 'items', 'at ceiling', 'largest'],
    ...[...result.foods.values()]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((f) => [
        f.name,
        units(f.ceilingUnits, f.unitName),
        String(f.items),
        `${f.itemsAtCeiling} (${pct(f.itemsAtCeiling, f.items)})`,
        f.items === 0 ? '-' : `${units(f.largestUnits, f.unitName)} = ${f.largestGrams} g`,
      ]),
  ];
  const t = result.total;
  const counts = (verdictOf: string) =>
    result.meals.filter((m) => mealVerdict(m).startsWith(verdictOf)).length;
  return [
    `week generations: ${t.generations}, failed ${t.failures}; options in band ${t.optionsInBand}/${t.options}; days in band ${t.daysInBand}/${t.days}`,
    `items at their ceiling: ${r.itemsAtCeiling}/${r.items} (${pct(r.itemsAtCeiling, r.items)}); plates with two protein-group foods: ${r.platesTwoProteins}/${r.plates}; plate weight median ${r.plateGramsP50} g, largest ${r.plateGramsMax} g (beverages excluded)`,
    `meals (profile x template meal): ${result.meals.length}; pass ${counts('pass')}, partial ${counts('partial')}, no plate in band ${counts('no plate')}, no candidates ${counts('no cand')}, can't reach ${counts("can't")}`,
    '',
    'Per profile and meal. reach = the most a plate could hold at the ceilings, each total on its own (an upper bound); alone = solveMeal per seed, and the worst closest plate kcal off target; plates = the generated options, and the totals the out-of-band ones missed (P protein, F fat, C carbs; + over the band, - under); at ceiling = items at their food ceiling; 2 proteins = plates with two protein-group foods.',
    table(mealRows),
    '',
    'Per food, across every generated option.',
    table(foodRows),
  ].join('\n');
};
