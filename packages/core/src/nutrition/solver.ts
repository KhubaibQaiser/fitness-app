import { err, ok, type Result } from '../shared/result';
import { type MacroTargets } from './types';

/**
 * Layer 2 — deterministic meal construction + portion solving.
 * Hard restriction filtering happens BEFORE this layer (SQL); the solver
 * additionally exposes `assertNoRestrictedFoods` as the independent second
 * allergen check that runs after generation (spec's two-check rule).
 * Seeded PRNG ⇒ identical inputs + seed reproduce the identical plan.
 */

export type FoodGroup =
  'protein' | 'staple' | 'vegetable' | 'fruit' | 'dairy' | 'fat' | 'snack' | 'beverage';

export type Per100g = {
  kcal: number;
  proteinG: number;
  fatG: number;
  carbsG: number;
  fiberG: number;
};

export type CandidateFood = {
  readonly id: string;
  readonly name: string;
  readonly foodGroup: FoodGroup;
  readonly per100g: Per100g;
  readonly allergenTags: readonly string[];
  /** Native serving units; portions move in 0.5-unit steps of the first unit. */
  readonly servingUnits: readonly { name: string; grams: number }[];
  /** Slots this food may appear in. Empty = never selected. */
  readonly allowedSlots: readonly MealSlot[];
  /** Layer-4 ranking seam — higher ranks earlier. Default 1. Slot-agnostic fallback for `rankBySlot`. */
  readonly rankScore?: number;
  /**
   * Slot-aware ranking (ADR-0015 D6) — `food_rankings` is keyed
   * `(foodId, slot, goal)` because a food can rank differently at breakfast
   * vs. dinner; `effectiveRank` prefers this for the slot actually being
   * filled, falling back to `rankScore` when a slot has no learned score.
   */
  readonly rankBySlot?: Partial<Record<MealSlot, number>>;
  /**
   * Realistic single-item serving ceiling, in native serving units
   * (`servingUnits[0]`) — e.g. 3 for an egg (piece = 50g ⇒ 150g ceiling).
   * Per-food, never a global gram cap (ADR-0015 D1). Undefined falls back
   * to a conservative default derived from the food's own serving size.
   */
  readonly maxUnits?: number;
};

export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack';

/** One way to fill a pattern part: foods of `group` tagged for any of `slots`. */
export type PatternChoice = { readonly group: FoodGroup; readonly slots: readonly MealSlot[] };

/**
 * One food on a plate. `choices` are tried in order and the first with any candidate food is the
 * part's pool (a fallback, never a mix), so a client without eggs still gets a breakfast protein.
 * An optional part may be left off the plate when the meal hits its target better without it.
 */
export type PatternPart = {
  readonly choices: readonly PatternChoice[];
  readonly optional?: boolean;
};

/** A meal's own macro make-up, as percent of its kcal from protein, fat and carbs (sums to 100). */
export type MacroShape = {
  readonly proteinPct: number;
  readonly fatPct: number;
  readonly carbsPct: number;
};

export type MealTemplateEntry = {
  readonly slot: MealSlot;
  /** Share of the day's kcal, 0 to 1; a template's shares sum to 1. */
  readonly share: number;
  readonly pattern: readonly PatternPart[];
  /**
   * Set on a meal whose foods can't carry the day's own macro split (a snack of fruit, nuts or
   * yogurt): its target takes this shape, and the meals without one share the rest of the day's
   * macros. See `mealTargets`.
   */
  readonly macroShape?: MacroShape;
};

export type SolvedItem = {
  readonly foodId: string;
  readonly foodName: string;
  readonly slot: MealSlot;
  readonly portionGrams: number;
  readonly portionLabel: string;
  readonly macros: { kcal: number; proteinG: number; fatG: number; carbsG: number };
};

export type SolvedMeal = {
  readonly slot: MealSlot;
  readonly mealIndex: number;
  readonly items: SolvedItem[];
  readonly totals: { kcal: number; proteinG: number; fatG: number; carbsG: number };
};

export type SolvedDay = {
  readonly day: number;
  readonly meals: SolvedMeal[];
  readonly totals: { kcal: number; proteinG: number; fatG: number; carbsG: number };
};

export type SolverError =
  | { readonly code: 'NO_CANDIDATES'; readonly group: FoodGroup }
  | {
      readonly code: 'SOLVER_INFEASIBLE';
      readonly detail: string;
      readonly bestErrorPct: number;
    };

/** The tenant's bands: kcal within `kcalTolerancePct`, each macro within `macroTolerancePct`. */
export type Tolerances = {
  readonly kcalTolerancePct: number;
  readonly macroTolerancePct: number;
};

export type SolverConfig = Tolerances & {
  readonly mealCount: 3 | 4 | 5;
  readonly seed: string;
  /**
   * The day's meals; defaults to `MEAL_TEMPLATES[mealCount]`. The seam a coach kitchen (ADR-0024)
   * feeds its own patterns through.
   */
  readonly template?: readonly MealTemplateEntry[];
  /** Search steps one call may spend; defaults to `SEARCH_NODE_BUDGET`. */
  readonly searchNodeBudget?: number;
};

export const DEFAULT_SOLVER_CONFIG: Omit<SolverConfig, 'seed'> = {
  mealCount: 3,
  kcalTolerancePct: 5,
  macroTolerancePct: 10,
};

/** Breakfast foods coaches expect — also documented on the Tools meals page. */
export const BREAKFAST_FOOD_NAMES = [
  'Egg (whole, boiled)',
  'Egg scrambled',
  'Omelette',
  'Greek yogurt (plain)',
  'Granola yogurt bowl',
  'Bran bread',
  'Oats (dry)',
  'Black coffee',
  'Green tea',
  'Chai with stevia',
] as const;

const one = (group: FoodGroup, ...slots: MealSlot[]): PatternChoice => ({ group, slots });
const need = (...choices: PatternChoice[]): PatternPart => ({ choices });
const maybe = (...choices: PatternChoice[]): PatternPart => ({ choices, optional: true });

/**
 * A snack's macro make-up: fruit with nuts, yogurt or dates. Chosen on the seeded catalog as the
 * shape the most snack sizes and exclusion sets can hit (S06 part 8, PR body); the day's own split
 * (a cut's 33% protein) is out of reach for a 150 kcal snack at half-serving steps.
 */
export const SNACK_MACRO_SHAPE: MacroShape = { proteinPct: 14, fatPct: 29, carbsPct: 57 };

/**
 * Every meal gets the food groups it needs to reach its target (owner ruling, S06 part 8). Foods
 * come from the slot pools the catalog tags them for; a part may borrow another slot's pool (rice
 * at dinner, fruit or peanut butter at breakfast, yogurt or an egg as a snack).
 */
const BREAKFAST_PATTERN: readonly PatternPart[] = [
  need(one('protein', 'breakfast'), one('dairy', 'breakfast'), one('protein', 'lunch', 'dinner')),
  maybe(one('dairy', 'breakfast')),
  need(one('staple', 'breakfast'), one('staple', 'lunch', 'dinner')),
  maybe(one('staple', 'breakfast')),
  maybe(one('fruit', 'snack')),
  maybe(one('fat', 'snack')),
  need(one('beverage', 'breakfast')),
];

const mainPattern = (slot: 'lunch' | 'dinner'): readonly PatternPart[] => [
  need(one('protein', slot), one('dairy', slot)),
  need(one('staple', 'lunch', 'dinner')),
  maybe(one('staple', 'lunch', 'dinner')),
  need(one('vegetable', slot), one('fruit', 'snack')),
  maybe(one('fat', 'lunch', 'dinner')),
];

const SNACK_PATTERN: readonly PatternPart[] = [
  need(one('fruit', 'snack'), one('snack', 'snack')),
  maybe(one('dairy', 'snack', 'breakfast')),
  maybe(one('protein', 'breakfast')),
  maybe(one('snack', 'snack')),
  maybe(one('fat', 'snack')),
  maybe(one('staple', 'breakfast')),
];

const breakfast = (share: number): MealTemplateEntry => ({
  slot: 'breakfast',
  share,
  pattern: BREAKFAST_PATTERN,
});
const lunch = (share: number): MealTemplateEntry => ({
  slot: 'lunch',
  share,
  pattern: mainPattern('lunch'),
});
const dinner = (share: number): MealTemplateEntry => ({
  slot: 'dinner',
  share,
  pattern: mainPattern('dinner'),
});
const snack = (share: number): MealTemplateEntry => ({
  slot: 'snack',
  share,
  pattern: SNACK_PATTERN,
  macroShape: SNACK_MACRO_SHAPE,
});

/** Default meal structure by meal count. `SolverConfig.template` replaces it. */
export const MEAL_TEMPLATES: Record<3 | 4 | 5, readonly MealTemplateEntry[]> = {
  3: [breakfast(0.28), lunch(0.47), dinner(0.25)],
  4: [breakfast(0.25), lunch(0.35), snack(0.12), dinner(0.28)],
  5: [breakfast(0.24), snack(0.08), lunch(0.32), snack(0.08), dinner(0.28)],
};

const OLIVE_OIL_NAME = 'Olive oil';

/** Deterministic PRNG (mulberry32 over a djb2 hash of the seed, finalized with murmur3's mix). */
export const seededRandom = (seed: string): (() => number) => {
  let h = 5381;
  for (let i = 0; i < seed.length; i += 1) {
    h = (h * 33) ^ seed.charCodeAt(i);
  }
  // murmur3's finalizer: seeds that differ in one character ("day:1", "day:2") get unrelated
  // streams, where raw djb2 values one apart gave correlated draws and repeated options.
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  let a = (h ^ (h >>> 16)) >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

type Totals = { kcal: number; proteinG: number; fatG: number; carbsG: number };

const ZERO: Totals = { kcal: 0, proteinG: 0, fatG: 0, carbsG: 0 };

const add = (a: Totals, b: Totals): Totals => ({
  kcal: a.kcal + b.kcal,
  proteinG: a.proteinG + b.proteinG,
  fatG: a.fatG + b.fatG,
  carbsG: a.carbsG + b.carbsG,
});

const sub = (a: Totals, b: Totals): Totals => ({
  kcal: a.kcal - b.kcal,
  proteinG: a.proteinG - b.proteinG,
  fatG: a.fatG - b.fatG,
  carbsG: a.carbsG - b.carbsG,
});

const SHARE_SUM_EPSILON = 1e-6;
const SHAPE_SUM_EPSILON = 0.5;

/**
 * Each meal's target, summing to the day's targets for kcal and every macro (so options in band
 * imply a day in band). kcal is the meal's share. A meal with a `macroShape` takes its macros from
 * that shape; the meals without one share what's left of each macro by their kcal share. When no
 * meal has a shape, or the shaped meals would take more of a macro than the day has, every meal
 * gets the equal share of every macro instead. Publish measures options against these same
 * targets (`packages/modules` `planDrift`). Throws on a template whose shares or shapes don't sum.
 */
export const mealTargets = (
  template: readonly MealTemplateEntry[],
  day: MacroTargets,
): MacroTargets[] => {
  const shareSum = template.reduce((sum, meal) => sum + meal.share, 0);
  if (template.length === 0 || Math.abs(shareSum - 1) > SHARE_SUM_EPSILON) {
    throw new Error(`meal template shares must sum to 1, got ${shareSum}`);
  }
  for (const meal of template) {
    if (!(meal.share > 0)) throw new Error(`meal share must be above 0, got ${meal.share}`);
    const shape = meal.macroShape;
    if (shape === undefined) continue;
    const pcts = [shape.proteinPct, shape.fatPct, shape.carbsPct];
    const sum = pcts.reduce((a, b) => a + b, 0);
    if (pcts.some((p) => p < 0) || Math.abs(sum - 100) > SHAPE_SUM_EPSILON) {
      throw new Error(`macro shape must be 0 or more and sum to 100, got ${pcts.join('/')}`);
    }
  }

  const equal = (meal: MealTemplateEntry): MacroTargets => ({
    kcal: day.kcal * meal.share,
    proteinG: day.proteinG * meal.share,
    fatG: day.fatG * meal.share,
    carbsG: day.carbsG * meal.share,
    fiberG: day.fiberG * meal.share,
  });
  const shaped = (meal: MealTemplateEntry, shape: MacroShape): MacroTargets => {
    const kcal = day.kcal * meal.share;
    return {
      kcal,
      proteinG: (kcal * shape.proteinPct) / 100 / 4,
      fatG: (kcal * shape.fatPct) / 100 / 9,
      carbsG: (kcal * shape.carbsPct) / 100 / 4,
      fiberG: day.fiberG * meal.share,
    };
  };

  const freeShare = template.reduce((sum, m) => sum + (m.macroShape ? 0 : m.share), 0);
  if (freeShare <= SHARE_SUM_EPSILON || freeShare >= 1 - SHARE_SUM_EPSILON) {
    return template.map(equal);
  }
  const taken = template.reduce<Totals>(
    (sum, m) => (m.macroShape ? add(sum, shaped(m, m.macroShape)) : sum),
    ZERO,
  );
  const left = sub(
    { kcal: day.kcal, proteinG: day.proteinG, fatG: day.fatG, carbsG: day.carbsG },
    taken,
  );
  if (left.proteinG < 0 || left.fatG < 0 || left.carbsG < 0) return template.map(equal);
  return template.map((meal) =>
    meal.macroShape
      ? shaped(meal, meal.macroShape)
      : {
          kcal: day.kcal * meal.share,
          proteinG: (left.proteinG * meal.share) / freeShare,
          fatG: (left.fatG * meal.share) / freeShare,
          carbsG: (left.carbsG * meal.share) / freeShare,
          fiberG: day.fiberG * meal.share,
        },
  );
};

const BAND_EPSILON = 1e-9;

const nutrientDeviation = (
  nutrient: keyof Totals,
  totals: Totals,
  target: Totals,
  tolerances: Tolerances,
): number => {
  const goal = target[nutrient];
  if (goal <= 0) return 0;
  const pct = nutrient === 'kcal' ? tolerances.kcalTolerancePct : tolerances.macroTolerancePct;
  return Math.abs(totals[nutrient] - goal) / goal / (pct / 100);
};

/**
 * How far totals sit from a target, in units of the band: the worst of kcal (against
 * `kcalTolerancePct`) and each macro (against `macroTolerancePct`). At or below 1 is in band. A
 * target of 0 or less isn't targeted and never counts against the totals.
 */
export const bandDeviation = (totals: Totals, target: Totals, tolerances: Tolerances): number =>
  Math.max(
    nutrientDeviation('kcal', totals, target, tolerances),
    nutrientDeviation('proteinG', totals, target, tolerances),
    nutrientDeviation('fatG', totals, target, tolerances),
    nutrientDeviation('carbsG', totals, target, tolerances),
  );

/** In band: the rule both the engine aims for and publish applies, per option and per day. */
export const withinBand = (totals: Totals, target: Totals, tolerances: Tolerances): boolean =>
  bandDeviation(totals, target, tolerances) <= 1 + BAND_EPSILON;

const UNIT_MIN = 0.5;
const UNIT_MAX = 8;
const UNIT_STEP = 0.5;
/** Conservative per-food ceiling in grams when `foods.max_units` is unset. */
const DEFAULT_MAX_UNITS_GRAMS = 250;
const EXTRA_DEVIATION_PER_NUTRIENT = 0.5;
/** Foods tried per pattern part, best ranked first; bounds the search on a large kitchen. */
const POOL_LIMIT = 8;
/**
 * Search steps (nodes visited, pruned or not) one call may spend: `solveDay` and `solveMeal` each,
 * `solveWeek` for the whole week, recovery retries included. Past it a search keeps what it found
 * (deterministic), so a day may come out of band and fail closed. A two-option week of the engine
 * bench spends 37,000 (median) to 153,000 steps; the cap holds a large kitchen of small-unit
 * foods to well under a second.
 */
export const SEARCH_NODE_BUDGET = 2_000_000;

/** What is left of a call's search budget, shared by every meal search in it. */
type Budget = { left: number };

/** Said in a failure's detail when the search stopped at its budget, not at a proven dead end. */
const spent = (budget: Budget): string =>
  budget.left <= 0 ? '; search budget spent before every plate was tried' : '';

const budgetFor = (config: Pick<SolverConfig, 'searchNodeBudget'>): Budget => ({
  left: config.searchNodeBudget ?? SEARCH_NODE_BUDGET,
});

/**
 * Realistic per-item serving ceiling in native serving units — per-food, never
 * a single global gram number (ADR-0015 D1: a flat cap is simultaneously too
 * high for calorie-dense fats and too low for bulky staples). Falls back to a
 * conservative default derived from the food's own serving size when the
 * catalog has not set an explicit `maxUnits`.
 */
const unitCeiling = (food: CandidateFood, unitGrams: number): number => {
  const fallback = Math.round(DEFAULT_MAX_UNITS_GRAMS / unitGrams / UNIT_STEP) * UNIT_STEP;
  const raw = food.maxUnits ?? fallback;
  return Math.min(UNIT_MAX, Math.max(UNIT_MIN, raw));
};

const effectiveRank = (food: CandidateFood, group: FoodGroup, slot: MealSlot): number => {
  const base = food.rankBySlot?.[slot] ?? food.rankScore ?? 1;
  // Olive oil is the preferred cooking fat; as a snack on its own it's no treat.
  if (group === 'fat' && slot !== 'snack' && food.name === OLIVE_OIL_NAME) return base + 2;
  return base;
};

/** One portion of a food, with the macros exactly as the plan item will store them. */
type Step = { units: number; grams: number; macros: Totals };

type PoolFood = {
  food: CandidateFood;
  /** The food's name, trimmed and lower-cased. */
  key: string;
  unitName: string;
  rank: number;
  steps: Step[];
  min: Totals;
  /** The largest step: macros only grow with the portion. */
  max: Totals;
};

type Pool = { optional: boolean; foods: PoolFood[] };

/**
 * A portion's macros as a plan item stores them (whole kcal, grams to 0.1). The engine and a
 * coach's edits both use it, so the engine's band is the one publish measures.
 */
export const portionMacros = (per100g: Per100g, grams: number): Totals => ({
  kcal: Math.round((per100g.kcal * grams) / 100),
  proteinG: Math.round(((per100g.proteinG * grams) / 100) * 10) / 10,
  fatG: Math.round(((per100g.fatG * grams) / 100) * 10) / 10,
  carbsG: Math.round(((per100g.carbsG * grams) / 100) * 10) / 10,
});

const stepFor = (food: CandidateFood, units: number, unitGrams: number): Step => {
  const grams = Number((units * unitGrams).toFixed(1));
  return { units, grams, macros: portionMacros(food.per100g, grams) };
};

const nameKey = (name: string): string => name.trim().toLowerCase();

const poolFood = (food: CandidateFood, group: FoodGroup, slot: MealSlot): PoolFood => {
  const unit = food.servingUnits[0] ?? { name: 'g', grams: 100 };
  // Beverages stay at one serving.
  const fixed = food.foodGroup === 'beverage';
  const top = fixed ? 1 : unitCeiling(food, unit.grams);
  const steps: Step[] = [];
  for (let units = fixed ? 1 : UNIT_MIN; units <= top + 1e-9; units += UNIT_STEP) {
    steps.push(stepFor(food, units, unit.grams));
  }
  return {
    food,
    key: nameKey(food.name),
    unitName: unit.name,
    rank: Math.max(1e-6, effectiveRank(food, group, slot)),
    steps,
    min: steps.reduceRight<Totals>((_, step) => step.macros, ZERO),
    max: steps.reduce<Totals>((_, step) => step.macros, ZERO),
  };
};

/** Each part's pool for a meal: the first choice with candidates, best ranked first, capped. */
const poolsFor = (
  meal: MealTemplateEntry,
  candidates: readonly CandidateFood[],
): Result<Pool[], SolverError> => {
  const pools: Pool[] = [];
  for (const part of meal.pattern) {
    let foods: PoolFood[] = [];
    for (const choice of part.choices) {
      foods = candidates
        .filter(
          (f) =>
            f.foodGroup === choice.group && f.allowedSlots.some((s) => choice.slots.includes(s)),
        )
        .map((f) => poolFood(f, choice.group, meal.slot))
        .sort((a, b) => b.rank - a.rank || a.food.id.localeCompare(b.food.id))
        .slice(0, POOL_LIMIT);
      if (foods.length > 0) break;
    }
    if (foods.length === 0 && part.optional !== true) {
      const group = part.choices[0]?.group;
      if (group === undefined)
        throw new Error(`meal ${meal.slot} has a pattern part with no choices`);
      return err({ code: 'NO_CANDIDATES', group });
    }
    pools.push({ optional: part.optional === true, foods });
  }
  return ok(pools);
};

type PlatePick = { food: PoolFood; step: Step };

type Plate = { picks: PlatePick[]; totals: Totals };

type Scored = { plate: Plate; score: number; inBand: boolean; weight: number; reuse: number };

/** Per-total bounds a plate must stay inside; macros and kcal only grow as foods are added. */
type Bounds = { lo: Totals; hi: Totals };

const UNBOUNDED: Bounds = {
  lo: ZERO,
  hi: { kcal: Infinity, proteinG: Infinity, fatG: Infinity, carbsG: Infinity },
};

const KEYS = ['kcal', 'proteinG', 'fatG', 'carbsG'] as const;

const exceeds = (totals: Totals, hi: Totals): boolean => KEYS.some((k) => totals[k] > hi[k]);

/**
 * Enumerate plates — one food per part (an optional part may be empty), each in half-unit steps up
 * to its ceiling — and keep the best-scoring plate per food combination. Plates that can't end
 * inside `bounds` are pruned. Every node visited spends one step of `budget`.
 */
const enumeratePlates = (
  pools: readonly Pool[],
  bounds: Bounds,
  score: (totals: Totals) => { score: number; inBand: boolean },
  used: ReadonlySet<string>,
  budget: Budget,
): Scored[] => {
  const best = new Map<string, Scored>();
  // The most the parts from `depth` on can still add, for pruning plates that can't reach `lo`.
  const reach: Totals[] = new Array<Totals>(pools.length + 1).fill(ZERO);
  for (let d = pools.length - 1; d >= 0; d -= 1) {
    const pool = pools[d];
    /* v8 ignore next -- @preserve unreachable: d indexes pools */
    if (pool === undefined) continue;
    const most = (k: keyof Totals) => Math.max(0, ...pool.foods.map((f) => f.max[k]));
    /* v8 ignore next -- @preserve unreachable: reach has pools.length + 1 entries */
    reach[d] = add(reach[d + 1] ?? ZERO, {
      kcal: most('kcal'),
      proteinG: most('proteinG'),
      fatG: most('fatG'),
      carbsG: most('carbsG'),
    });
  }
  const picks: PlatePick[] = [];

  const walk = (depth: number, totals: Totals): void => {
    if (budget.left <= 0) return;
    budget.left -= 1;
    /* v8 ignore next -- @preserve unreachable: depth runs 0..pools.length, all in reach */
    const left = reach[depth] ?? ZERO;
    if (KEYS.some((k) => totals[k] + left[k] < bounds.lo[k])) return;
    const pool = pools[depth];
    if (pool === undefined) {
      if (picks.length === 0) return;
      const s = score(totals);
      const key = picks.map((p) => p.food.food.id).join('|');
      const held = best.get(key);
      if (held === undefined || s.score < held.score) {
        best.set(key, {
          plate: { picks: [...picks], totals },
          score: s.score,
          inBand: s.inBand,
          weight: picks.reduce((w, p) => w * p.food.rank, 1),
          reuse: picks.filter((p) => used.has(p.food.food.id)).length,
        });
      }
      return;
    }
    if (pool.optional) walk(depth + 1, totals);
    for (const food of pool.foods) {
      // One food once per plate, by id and by name (a catalog can hold two rows of one food).
      if (picks.some((p) => p.food.food.id === food.food.id || p.food.key === food.key)) continue;
      for (const step of food.steps) {
        const next = add(totals, step.macros);
        if (exceeds(next, bounds.hi)) break;
        picks.push({ food, step });
        walk(depth + 1, next);
        picks.pop();
      }
    }
  };
  walk(0, ZERO);
  return [...best.values()];
};

const LIKENESS = { different: 0, sameMainFood: 1, sameFoods: 2 } as const;

const foodsOf = (meal: SolvedMeal): string[] => meal.items.map((i) => nameKey(i.foodName));

const likenessToMeal = (foods: readonly string[], meal: SolvedMeal): number => {
  const mealFoods = foodsOf(meal);
  if (foods.length === mealFoods.length && foods.every((f) => mealFoods.includes(f))) {
    return LIKENESS.sameFoods;
  }
  return foods[0] === mealFoods[0] ? LIKENESS.sameMainFood : LIKENESS.different;
};

const likeness = (foods: readonly string[], earlier: readonly SolvedMeal[]): number =>
  Math.max(LIKENESS.different, ...earlier.map((meal) => likenessToMeal(foods, meal)));

const plateLikeness = ({ plate }: Scored, earlier: readonly SolvedMeal[]): number =>
  likeness(
    plate.picks.map((p) => p.food.key),
    earlier,
  );

type OtherMeal = {
  readonly earlier: readonly SolvedMeal[];
  readonly closeEnough: (totals: Totals) => boolean;
};

const ANY_MEAL: OtherMeal = { earlier: [], closeEnough: () => false };

const staysCloseTo = (
  reference: Totals,
  totals: Totals,
  goal: Totals,
  tolerances: Tolerances,
): boolean =>
  KEYS.every((nutrient) => {
    const before = nutrientDeviation(nutrient, reference, goal, tolerances);
    const furthest = before <= 1 + BAND_EPSILON ? 1 : before + EXTRA_DEVIATION_PER_NUTRIENT;
    return nutrientDeviation(nutrient, totals, goal, tolerances) <= furthest + BAND_EPSILON;
  });

const closestOf = (plates: readonly Scored[]): Scored | undefined =>
  plates.reduce<Scored | undefined>(
    (a, b) => (a === undefined || b.score < a.score ? b : a),
    undefined,
  );

const chooseOutOfBand = (
  found: readonly Scored[],
  { earlier, closeEnough }: OtherMeal,
): Scored | undefined =>
  closestOf(
    found.filter(
      (s) => closeEnough(s.plate.totals) && plateLikeness(s, earlier) < LIKENESS.sameFoods,
    ),
  ) ?? closestOf(found);

const choosePlate = (
  found: readonly Scored[],
  rand: () => number,
  other: OtherMeal,
): Scored | undefined => {
  const everyInBand = found.filter((s) => s.inBand);
  if (everyInBand.length === 0) return chooseOutOfBand(found, other);
  const leastLike = Math.min(...everyInBand.map((s) => plateLikeness(s, other.earlier)));
  const inBand = everyInBand.filter((s) => plateLikeness(s, other.earlier) === leastLike);
  const leastReuse = Math.min(...inBand.map((s) => s.reuse));
  let chosen: Scored | undefined;
  let chosenKey = -1;
  for (const s of inBand) {
    if (s.reuse !== leastReuse) continue;
    // Weighted reservoir draw (Efraimidis-Spirakis): the largest u^(1/w) wins.
    const key = rand() ** (1 / s.weight);
    if (key > chosenKey) {
      chosen = s;
      chosenKey = key;
    }
  }
  return chosen;
};

/**
 * Search a meal: plates inside `band` first (in band by construction), then, with none, plates
 * inside `near` for the closest, then any plate (budgeted).
 */
const searchMeal = (
  pools: readonly Pool[],
  band: Bounds,
  near: Bounds,
  score: (totals: Totals) => { score: number; inBand: boolean },
  used: ReadonlySet<string>,
  rand: () => number,
  budget: Budget,
  other: OtherMeal = ANY_MEAL,
): Scored | undefined => {
  for (const bounds of [band, near, UNBOUNDED]) {
    const found = enumeratePlates(pools, bounds, score, used, budget);
    if (found.length > 0) return choosePlate(found, rand, other);
  }
  return undefined;
};

/** The band around a target; a total with a target of 0 or less is unbounded, as in `bandDeviation`. */
const bandBounds = (target: Totals, tolerances: Tolerances, only?: 'kcal'): Bounds => {
  const lo = { ...ZERO };
  const hi = { ...UNBOUNDED.hi };
  for (const k of KEYS) {
    if (only !== undefined && k !== only) continue;
    const goal = target[k];
    if (goal <= 0) continue;
    const pct = (k === 'kcal' ? tolerances.kcalTolerancePct : tolerances.macroTolerancePct) / 100;
    lo[k] = goal * (1 - pct) - BAND_EPSILON * goal;
    hi[k] = goal * (1 + pct) + BAND_EPSILON * goal;
  }
  return { lo, hi };
};

const toSolvedItem = (pick: PlatePick, slot: MealSlot): SolvedItem => ({
  foodId: pick.food.food.id,
  foodName: pick.food.food.name,
  slot,
  portionGrams: pick.step.grams,
  portionLabel: `${pick.step.units} ${pick.food.unitName}`,
  macros: pick.step.macros,
});

const itemTotals = (items: readonly SolvedItem[]): Totals =>
  items.reduce<Totals>((acc, i) => add(acc, i.macros), ZERO);

const sumRounded = (items: readonly SolvedItem[]) => {
  const t = itemTotals(items);
  return {
    kcal: Math.round(t.kcal),
    proteinG: Math.round(t.proteinG),
    fatG: Math.round(t.fatG),
    carbsG: Math.round(t.carbsG),
  };
};

const templateOf = (config: SolverConfig): readonly MealTemplateEntry[] =>
  config.template ?? MEAL_TEMPLATES[config.mealCount];

const errorPct = (value: number, target: number): number =>
  Math.round((Math.abs(value - target) / target) * 1000) / 10;

/**
 * Solve a single day. Each meal is searched for a plate inside its own band (`mealTargets`), so
 * every option of a generated plan is in band whenever the catalog allows it, and the day follows.
 * When a meal has no plate in band, its closest plate stays (publish shows the drift and asks for
 * the acknowledgement) and, if the day is then out of band, those meals are re-searched with the
 * day's band first. A day still out of band is `SOLVER_INFEASIBLE`: never returned.
 */
export const solveDay = (
  day: number,
  targets: MacroTargets,
  candidates: readonly CandidateFood[],
  config: SolverConfig,
): Result<SolvedDay, SolverError> =>
  solveDayWithin(day, targets, candidates, config, budgetFor(config));

const solveDayWithin = (
  day: number,
  targets: MacroTargets,
  candidates: readonly CandidateFood[],
  config: SolverConfig,
  budget: Budget,
  otherMealAt: (mealIndex: number, goal: Totals) => OtherMeal = () => ANY_MEAL,
): Result<SolvedDay, SolverError> => {
  const template = templateOf(config);
  const goals = mealTargets(template, targets);
  const rand = seededRandom(`${config.seed}:day:${day}`);

  const pools: Pool[][] = [];
  for (const meal of template) {
    const built = poolsFor(meal, candidates);
    if (!built.ok) return built;
    pools.push(built.value);
  }

  const plates: Plate[] = [];
  const used = new Set<string>();
  for (const [i, meal] of template.entries()) {
    const goal = goals[i];
    const pool = pools[i];
    /* v8 ignore next -- @preserve unreachable: goals and pools are built from the same template */
    if (goal === undefined || pool === undefined) throw new Error(`meal ${i} missing`);
    const score = (totals: Totals) => {
      const dev = bandDeviation(totals, goal, config);
      return { score: dev, inBand: dev <= 1 + BAND_EPSILON };
    };
    const chosen = searchMeal(
      pool,
      bandBounds(goal, config),
      bandBounds(goal, config, 'kcal'),
      score,
      used,
      rand,
      budget,
      otherMealAt(i, goal),
    );
    if (chosen === undefined) {
      return err({
        code: 'SOLVER_INFEASIBLE',
        detail: `day ${day}: no plate for meal ${i} (${meal.slot})${spent(budget)}`,
        bestErrorPct: 100,
      });
    }
    plates.push(chosen.plate);
    for (const p of chosen.plate.picks) used.add(p.food.food.id);
  }

  const dayTotals = () => plates.reduce<Totals>((acc, p) => add(acc, p.totals), ZERO);
  if (!withinBand(dayTotals(), targets, config)) {
    // Re-search the meals out of their band, then any meal, with the day's band first.
    const outOfBand = template
      .map((_, i) => i)
      .filter((i) => {
        const plate = plates[i];
        const goal = goals[i];
        /* v8 ignore next -- @preserve unreachable: both indexed by the template */
        if (plate === undefined || goal === undefined) return false;
        return !withinBand(plate.totals, goal, config);
      });
    const order = [...new Set([...outOfBand, ...template.map((_, i) => i)])];
    for (const i of order) {
      if (withinBand(dayTotals(), targets, config)) break;
      const plate = plates[i];
      const goal = goals[i];
      const pool = pools[i];
      /* v8 ignore next -- @preserve unreachable: all indexed by the template */
      if (plate === undefined || goal === undefined || pool === undefined) continue;
      const others = sub(dayTotals(), plate.totals);
      // What this meal may add for the day to land in band, given the other meals.
      const dayBand = bandBounds(targets, config);
      const room = (b: Totals): Totals => ({
        kcal: Math.max(0, b.kcal - others.kcal),
        proteinG: Math.max(0, b.proteinG - others.proteinG),
        fatG: Math.max(0, b.fatG - others.fatG),
        carbsG: Math.max(0, b.carbsG - others.carbsG),
      });
      const fits: Bounds = { lo: room(dayBand.lo), hi: sub(dayBand.hi, others) };
      const score = (totals: Totals) => {
        const dayDev = bandDeviation(add(others, totals), targets, config);
        const mealDev = bandDeviation(totals, goal, config);
        return {
          score: (dayDev > 1 + BAND_EPSILON ? 1000 + dayDev : 0) + mealDev,
          inBand: false,
        };
      };
      const chosen = searchMeal(
        pool,
        fits,
        { lo: { ...ZERO, kcal: fits.lo.kcal }, hi: { ...UNBOUNDED.hi, kcal: fits.hi.kcal } },
        score,
        new Set(),
        rand,
        budget,
      );
      /* v8 ignore next -- @preserve unreachable: the first pass already found a plate for these pools */
      if (chosen === undefined) continue;
      if (chosen.score < score(plate.totals).score) plates[i] = chosen.plate;
    }
  }

  const totals = dayTotals();
  if (!withinBand(totals, targets, config)) {
    return err({
      code: 'SOLVER_INFEASIBLE',
      detail: `day ${day}: no plates put the day in band (kcal ${Math.round(totals.kcal)} vs target ${targets.kcal})${spent(budget)}`,
      bestErrorPct: errorPct(totals.kcal, targets.kcal),
    });
  }

  const meals: SolvedMeal[] = template.map((meal, mealIndex) => {
    /* v8 ignore next -- @preserve unreachable: plates has one entry per template meal */
    const items = (plates[mealIndex]?.picks ?? []).map((p) => toSolvedItem(p, meal.slot));
    return { slot: meal.slot, mealIndex, items, totals: sumRounded(items) };
  });
  return ok({ day, meals, totals: sumRounded(meals.flatMap((m) => m.items)) });
};

/**
 * Solve one meal of the template on its own, to its target from `mealTargets` — the entry point
 * for regenerating one meal without touching any other meal, option or plan (ADR-0015 D3). Same
 * search as `solveDay`. `usedElsewhereThatDay` steers it away from foods already in the option's
 * other meals. A meal with no plate in its band is `SOLVER_INFEASIBLE`.
 */
export const solveMeal = (
  mealIndex: number,
  targets: MacroTargets,
  candidates: readonly CandidateFood[],
  config: SolverConfig,
  usedElsewhereThatDay: ReadonlySet<string> = new Set(),
): Result<SolvedMeal, SolverError> => {
  const template = templateOf(config);
  const meal = template[mealIndex];
  const goal = mealTargets(template, targets)[mealIndex];
  if (meal === undefined || goal === undefined) {
    throw new RangeError(`meal ${mealIndex} is not in the ${template.length}-meal template`);
  }
  const built = poolsFor(meal, candidates);
  if (!built.ok) return built;
  const budget = budgetFor(config);
  const score = (totals: Totals) => {
    const dev = bandDeviation(totals, goal, config);
    return { score: dev, inBand: dev <= 1 + BAND_EPSILON };
  };
  const chosen = searchMeal(
    built.value,
    bandBounds(goal, config),
    bandBounds(goal, config, 'kcal'),
    score,
    usedElsewhereThatDay,
    seededRandom(`${config.seed}:meal:${mealIndex}`),
    budget,
  );
  if (!chosen?.inBand) {
    const kcal = chosen?.plate.totals.kcal ?? 0;
    return err({
      code: 'SOLVER_INFEASIBLE',
      detail: `meal ${mealIndex} (${meal.slot}): no plate in band (kcal ${Math.round(kcal)} vs target ${Math.round(goal.kcal)})${spent(budget)}`,
      bestErrorPct: errorPct(kcal, goal.kcal),
    });
  }
  const items = chosen.plate.picks.map((p) => toSolvedItem(p, meal.slot));
  return ok({ slot: meal.slot, mealIndex, items, totals: sumRounded(items) });
};

export type RefitConfig = Tolerances & Pick<SolverConfig, 'searchNodeBudget'>;

export const MAX_REFIT_FOODS = 8;
export const REFIT_NODE_BUDGET = 200_000;

export type RefitError =
  | { readonly code: 'NO_FOODS' }
  | { readonly code: 'TOO_MANY_FOODS'; readonly maxFoods: number }
  | { readonly code: 'DUPLICATE_FOOD'; readonly foodId: string }
  | {
      readonly code: 'TARGET_OUT_OF_REACH' | 'NO_AMOUNTS_IN_RANGE';
      readonly reachedKcal: number;
      readonly targetKcal: number;
    }
  | { readonly code: 'SEARCH_LIMIT' };

export type RefittedMeal = Pick<SolvedMeal, 'slot' | 'items' | 'totals'> & {
  readonly macrosInRange: boolean;
};

export const refitMeal = (
  slot: MealSlot,
  foods: readonly CandidateFood[],
  target: MacroTargets,
  config: RefitConfig,
): Result<RefittedMeal, RefitError> => {
  for (const total of KEYS) {
    if (!Number.isFinite(target[total])) {
      throw new RangeError(`meal ${total} must be a finite number, got ${target[total]}`);
    }
  }
  if (target.kcal <= 0) throw new RangeError(`meal kcal must be above 0, got ${target.kcal}`);
  if (foods.length === 0) return err({ code: 'NO_FOODS' });
  if (foods.length > MAX_REFIT_FOODS) {
    return err({ code: 'TOO_MANY_FOODS', maxFoods: MAX_REFIT_FOODS });
  }

  const portions = foods.map((food) => poolFood(food, food.foodGroup, slot));
  const twice = portions.find((p, i) =>
    portions.slice(0, i).some((q) => q.food.id === p.food.id || q.key === p.key),
  );
  if (twice !== undefined) return err({ code: 'DUPLICATE_FOOD', foodId: twice.food.id });

  const kcalBand = bandBounds(target, config, 'kcal');
  const least = portions.reduce((sum, p) => sum + p.min.kcal, 0);
  const most = portions.reduce((sum, p) => sum + p.max.kcal, 0);
  const missed = (code: 'TARGET_OUT_OF_REACH' | 'NO_AMOUNTS_IN_RANGE', reachedKcal: number) =>
    err({ code, reachedKcal, targetKcal: target.kcal });
  if (most < kcalBand.lo.kcal) return missed('TARGET_OUT_OF_REACH', most);
  if (least > kcalBand.hi.kcal) return missed('TARGET_OUT_OF_REACH', least);

  const goalFor = (total: keyof Totals): Totals => ({ ...ZERO, [total]: target[total] });
  const kcalGoal = goalFor('kcal');
  const macroGoals = [goalFor('proteinG'), goalFor('fatG'), goalFor('carbsG')];
  const score = (totals: Totals) => {
    if (withinBand(totals, target, config)) {
      return { score: bandDeviation(totals, target, config), inBand: true };
    }
    const goals = withinBand(totals, kcalGoal, config) ? macroGoals : [kcalGoal];
    return {
      score: goals.reduce((sum, goal) => sum + bandDeviation(totals, goal, config), 0),
      inBand: false,
    };
  };
  const closest = searchMeal(
    portions.map((p) => ({ optional: false, foods: [p] })),
    bandBounds(target, config),
    kcalBand,
    score,
    new Set(),
    () => 0,
    { left: config.searchNodeBudget ?? REFIT_NODE_BUDGET },
  );
  if (closest === undefined) return err({ code: 'SEARCH_LIMIT' });
  const { picks, totals } = closest.plate;
  if (!withinBand(totals, kcalGoal, config)) return missed('NO_AMOUNTS_IN_RANGE', totals.kcal);
  const items = picks.map((pick) => toSolvedItem(pick, slot));
  return ok({ slot, items, totals: sumRounded(items), macrosInRange: closest.inBand });
};

/** Week-level generation mode (ADR-0015 D5). */
export type WeekMode = 'daily_template' | 'rotating_template';

const cloneAsDay = (template: SolvedDay, day: number): SolvedDay => ({
  day,
  meals: template.meals.map((meal) => ({
    ...meal,
    items: meal.items.map((item) => ({ ...item })),
  })),
  totals: { ...template.totals },
});

/** `solveDay` plus the existing deterministic recovery-retry policy, shared by both week modes. */
const solveDayWithRecovery = (
  day: number,
  targets: MacroTargets,
  candidates: readonly CandidateFood[],
  config: SolverConfig,
  budget: Budget,
): Result<SolvedDay, SolverError> => {
  let solved = solveDayWithin(day, targets, candidates, config, budget);
  // A retry only re-draws among plates in band; it stops when the week's budget is spent.
  for (let recovery = 0; !solved.ok && recovery < 8 && budget.left > 0; recovery += 1) {
    if (solved.error.code !== 'SOLVER_INFEASIBLE') return solved;
    solved = solveDayWithin(
      day,
      targets,
      candidates,
      { ...config, seed: `${config.seed}:r${recovery}` },
      budget,
    );
  }
  return solved;
};

/**
 * Solve a weekly plan as a daily template: one day solved, then cloned to days 2–7.
 * Per-day variety is coach-authored via edits, not solver randomness (ADR-0001) —
 * this remains the default; `rotating_template` (below) is opt-in.
 */
const solveDailyTemplateWeek = (
  targets: MacroTargets,
  candidates: readonly CandidateFood[],
  config: SolverConfig,
  budget: Budget,
): Result<SolvedDay[], SolverError> => {
  const solved = solveDayWithRecovery(1, targets, candidates, config, budget);
  if (!solved.ok) return solved;
  const template = solved.value;
  const days: SolvedDay[] = [template];
  for (let day = 2; day <= 7; day += 1) {
    days.push(cloneAsDay(template, day));
  }
  return ok(days);
};

const mealsAt = (mealIndex: number, days: readonly SolvedDay[]): SolvedMeal[] =>
  days.flatMap((day) => day.meals.filter((meal) => meal.mealIndex === mealIndex));

const totalsOf = (meals: readonly SolvedMeal[]): Totals =>
  itemTotals(meals.flatMap((meal) => meal.items));

const repeatedMeals = (meals: readonly SolvedMeal[], earlier: readonly SolvedDay[]): number =>
  meals.filter(
    (meal) => likeness(foodsOf(meal), mealsAt(meal.mealIndex, earlier)) === LIKENESS.sameFoods,
  ).length;

const withFewerRepeats = (
  solved: SolvedDay,
  earlier: readonly SolvedDay[],
  targets: MacroTargets,
  candidates: readonly CandidateFood[],
  config: SolverConfig,
  budget: Budget,
): SolvedDay => {
  const repeated = repeatedMeals(solved.meals, earlier);
  if (repeated === 0) return solved;
  const closeEnoughAt = (mealIndex: number, goal: Totals) => (totals: Totals) =>
    staysCloseTo(totalsOf(mealsAt(mealIndex, [solved])), totals, goal, config);
  const other = solveDayWithin(solved.day, targets, candidates, config, budget, (i, goal) => ({
    earlier: mealsAt(i, earlier),
    closeEnough: closeEnoughAt(i, goal),
  }));
  const searchFinished = budget.left > 0;
  if (!other.ok || !searchFinished) return solved;

  const meals = mealTargets(templateOf(config), targets).flatMap((goal, i) => {
    const first = mealsAt(i, [solved]);
    const tried = mealsAt(i, [other.value]);
    const newlyRepeats = repeatedMeals(tried, earlier) > repeatedMeals(first, earlier);
    return !newlyRepeats && closeEnoughAt(i, goal)(totalsOf(tried)) ? tried : first;
  });
  if (repeatedMeals(meals, earlier) >= repeated) return solved;
  if (!withinBand(totalsOf(meals), targets, config)) return solved;
  return { day: solved.day, meals, totals: sumRounded(meals.flatMap((meal) => meal.items)) };
};

const solveRotatingTemplateWeek = (
  targets: MacroTargets,
  candidates: readonly CandidateFood[],
  config: SolverConfig,
  templateCount: number,
  budget: Budget,
): Result<SolvedDay[], SolverError> => {
  const count = Math.min(7, Math.max(1, Math.round(templateCount)));
  const templates: SolvedDay[] = [];
  for (let t = 1; t <= count; t += 1) {
    const solved = solveDayWithRecovery(t, targets, candidates, config, budget);
    if (!solved.ok) return solved;
    templates.push(solved.value);
  }
  const options: SolvedDay[] = [];
  for (const solved of templates) {
    options.push(withFewerRepeats(solved, options, targets, candidates, config, budget));
  }

  const days: SolvedDay[] = [];
  for (let day = 1; day <= 7; day += 1) {
    const template = options[(day - 1) % count];
    /* v8 ignore next -- @preserve unreachable: count is clamped >=1 and templates has exactly `count` entries */
    if (!template)
      return err({
        code: 'SOLVER_INFEASIBLE',
        detail: 'rotation index out of bounds',
        bestErrorPct: 0,
      });
    days.push(cloneAsDay(template, day));
  }
  return ok(days);
};

/**
 * Solve a weekly plan. `daily_template` (default) preserves the exact
 * existing behavior; `rotating_template` is the ADR-0015 D5 opt-in.
 */
export const solveWeek = (
  targets: MacroTargets,
  candidates: readonly CandidateFood[],
  config: SolverConfig,
  weekMode: WeekMode = 'daily_template',
  templateCount = 3,
): Result<SolvedDay[], SolverError> =>
  weekMode === 'rotating_template'
    ? solveRotatingTemplateWeek(targets, candidates, config, templateCount, budgetFor(config))
    : solveDailyTemplateWeek(targets, candidates, config, budgetFor(config));

/**
 * Independent post-generation allergen assertion (the second of two checks;
 * the first is the SQL hard filter BEFORE generation). Never delegated to
 * a model, tested to 100% branch.
 */
export const assertNoRestrictedFoods = (
  items: readonly { foodId: string }[],
  foodsById: ReadonlyMap<string, Pick<CandidateFood, 'allergenTags'>>,
  restrictedAllergenCodes: readonly string[],
): Result<true, { code: 'RESTRICTED_FOOD_PRESENT'; foodId: string; allergen: string }> => {
  const restricted = new Set(restrictedAllergenCodes);
  for (const item of items) {
    const food = foodsById.get(item.foodId);
    if (food === undefined) {
      return err({
        code: 'RESTRICTED_FOOD_PRESENT',
        foodId: item.foodId,
        allergen: 'unknown_food',
      });
    }
    for (const tag of food.allergenTags) {
      if (restricted.has(tag)) {
        return err({ code: 'RESTRICTED_FOOD_PRESENT', foodId: item.foodId, allergen: tag });
      }
    }
  }
  return ok(true);
};
