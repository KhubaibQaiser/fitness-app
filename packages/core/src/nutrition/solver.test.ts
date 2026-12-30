import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  assertNoRestrictedFoods,
  bandDeviation,
  DEFAULT_SOLVER_CONFIG,
  MEAL_TEMPLATES,
  mealTargets,
  seededRandom,
  SNACK_MACRO_SHAPE,
  solveDay,
  solveMeal,
  solveWeek,
  withinBand,
  type CandidateFood,
  type MealSlot,
  type MealTemplateEntry,
  type SolvedDay,
  type SolvedItem,
  type SolverConfig,
} from './solver';
import { type MacroTargets } from './types';

const food = (
  id: string,
  foodGroup: CandidateFood['foodGroup'],
  per100g: CandidateFood['per100g'],
  over: Partial<CandidateFood> = {},
): CandidateFood => ({
  id,
  name: id,
  foodGroup,
  per100g,
  allergenTags: [],
  servingUnits: [{ name: 'serving', grams: 100 }],
  allowedSlots: ['breakfast', 'lunch', 'dinner', 'snack'],
  ...over,
});

const slots = (...s: MealSlot[]): readonly MealSlot[] => s;

/** Test fixture covering breakfast / lunch / dinner / snack pools. */
const CANDIDATES: CandidateFood[] = [
  food(
    'chicken',
    'protein',
    { kcal: 165, proteinG: 31, fatG: 3.6, carbsG: 0, fiberG: 0 },
    {
      servingUnits: [{ name: 'piece', grams: 120 }],
      rankScore: 2,
      allowedSlots: slots('lunch', 'dinner'),
    },
  ),
  food(
    'daal',
    'protein',
    { kcal: 116, proteinG: 9, fatG: 0.4, carbsG: 20, fiberG: 8 },
    {
      servingUnits: [{ name: 'cup', grams: 200 }],
      allowedSlots: slots('lunch', 'dinner'),
    },
  ),
  food(
    'fish',
    'protein',
    { kcal: 96, proteinG: 20, fatG: 1.7, carbsG: 0, fiberG: 0 },
    {
      allowedSlots: slots('lunch', 'dinner'),
    },
  ),
  food(
    'egg',
    'protein',
    { kcal: 155, proteinG: 13, fatG: 11, carbsG: 1.1, fiberG: 0 },
    {
      servingUnits: [{ name: 'piece', grams: 50 }],
      allowedSlots: slots('breakfast'),
      name: 'Egg (whole, boiled)',
    },
  ),
  food(
    'roti',
    'staple',
    { kcal: 264, proteinG: 9, fatG: 4, carbsG: 51, fiberG: 7 },
    {
      servingUnits: [{ name: 'roti', grams: 40 }],
      allergenTags: ['wheat_gluten'],
      allowedSlots: slots('lunch'),
    },
  ),
  food(
    'rice',
    'staple',
    { kcal: 130, proteinG: 2.7, fatG: 0.3, carbsG: 28, fiberG: 0.4 },
    {
      servingUnits: [{ name: 'cup', grams: 160 }],
      allowedSlots: slots('lunch'),
    },
  ),
  food(
    'oats',
    'staple',
    { kcal: 389, proteinG: 16.9, fatG: 6.9, carbsG: 66, fiberG: 10.6 },
    {
      servingUnits: [{ name: 'cup', grams: 80 }],
      allowedSlots: slots('breakfast'),
      name: 'Oats (dry)',
    },
  ),
  food(
    'bran',
    'staple',
    { kcal: 247, proteinG: 13, fatG: 3.5, carbsG: 41, fiberG: 7 },
    {
      servingUnits: [{ name: 'slice', grams: 35 }],
      allowedSlots: slots('breakfast'),
    },
  ),
  food(
    'sabzi',
    'vegetable',
    { kcal: 90, proteinG: 2, fatG: 4.5, carbsG: 11, fiberG: 2 },
    {
      servingUnits: [{ name: 'serving', grams: 150 }],
      allowedSlots: slots('lunch', 'dinner'),
    },
  ),
  food(
    'salad',
    'vegetable',
    { kcal: 25, proteinG: 1, fatG: 0.2, carbsG: 5, fiberG: 1.5 },
    {
      allowedSlots: slots('lunch', 'dinner'),
    },
  ),
  food(
    'banana',
    'fruit',
    { kcal: 89, proteinG: 1.1, fatG: 0.3, carbsG: 23, fiberG: 2.6 },
    {
      servingUnits: [{ name: 'piece', grams: 118 }],
      allowedSlots: slots('snack'),
    },
  ),
  food(
    'yogurt',
    'dairy',
    { kcal: 59, proteinG: 10, fatG: 0.4, carbsG: 3.6, fiberG: 0 },
    {
      servingUnits: [{ name: 'cup', grams: 245 }],
      allowedSlots: slots('breakfast'),
      name: 'Greek yogurt (plain)',
    },
  ),
  food(
    'almonds',
    'fat',
    { kcal: 579, proteinG: 21, fatG: 50, carbsG: 22, fiberG: 12.5 },
    {
      servingUnits: [{ name: 'handful', grams: 28 }],
      allergenTags: ['tree_nut'],
      allowedSlots: slots('lunch', 'snack'),
    },
  ),
  food(
    'oil',
    'fat',
    { kcal: 884, proteinG: 0, fatG: 100, carbsG: 0, fiberG: 0 },
    {
      servingUnits: [{ name: 'tbsp', grams: 13.5 }],
      allowedSlots: slots('lunch', 'snack'),
      name: 'Olive oil',
      rankScore: 3,
    },
  ),
  food(
    'ghee',
    'fat',
    { kcal: 900, proteinG: 0, fatG: 100, carbsG: 0, fiberG: 0 },
    {
      servingUnits: [{ name: 'tsp', grams: 4.2 }],
      allowedSlots: slots('lunch'),
      name: 'Desi ghee',
    },
  ),
  food(
    'coffee',
    'beverage',
    { kcal: 2, proteinG: 0.1, fatG: 0, carbsG: 0, fiberG: 0 },
    {
      servingUnits: [{ name: 'cup', grams: 240 }],
      allowedSlots: slots('breakfast'),
      name: 'Black coffee',
    },
  ),
  food(
    'tea',
    'beverage',
    { kcal: 1, proteinG: 0, fatG: 0, carbsG: 0, fiberG: 0 },
    {
      servingUnits: [{ name: 'cup', grams: 240 }],
      allowedSlots: slots('breakfast'),
      name: 'Green tea',
    },
  ),
  food(
    'dates',
    'snack',
    { kcal: 277, proteinG: 1.8, fatG: 0.2, carbsG: 75, fiberG: 6.7 },
    {
      servingUnits: [{ name: 'piece', grams: 7.1 }],
      allowedSlots: slots('snack'),
    },
  ),
];

const TARGETS: MacroTargets = { kcal: 2200, proteinG: 176, fatG: 72, carbsG: 212, fiberG: 31 };

/** Totals of items as stored (the macros publish sums), unrounded by `SolvedMeal.totals`. */
const exact = (items: readonly SolvedItem[]) =>
  items.reduce(
    (t, i) => ({
      kcal: t.kcal + i.macros.kcal,
      proteinG: t.proteinG + i.macros.proteinG,
      fatG: t.fatG + i.macros.fatG,
      carbsG: t.carbsG + i.macros.carbsG,
    }),
    { kcal: 0, proteinG: 0, fatG: 0, carbsG: 0 },
  );

const config = (over: Partial<SolverConfig> = {}): SolverConfig => ({
  ...DEFAULT_SOLVER_CONFIG,
  seed: 'test-seed',
  ...over,
});

describe('seededRandom', () => {
  it('is deterministic per seed and varies across seeds', () => {
    const a1 = seededRandom('alpha');
    const a2 = seededRandom('alpha');
    const b = seededRandom('bravo');
    const seqA1 = [a1(), a1(), a1()];
    const seqA2 = [a2(), a2(), a2()];
    const seqB = [b(), b(), b()];
    expect(seqA1).toEqual(seqA2);
    expect(seqA1).not.toEqual(seqB);
    for (const v of seqA1) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe('solveDay', () => {
  it('solves within plan tolerances (±5% kcal, ±10% per macro)', () => {
    const result = solveDay(1, TARGETS, CANDIDATES, config({ mealCount: 4 }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const { totals, meals } = result.value;
    expect(Math.abs(totals.kcal - TARGETS.kcal) / TARGETS.kcal).toBeLessThanOrEqual(0.05);
    expect(Math.abs(totals.proteinG - TARGETS.proteinG) / TARGETS.proteinG).toBeLessThanOrEqual(
      0.1,
    );
    expect(Math.abs(totals.fatG - TARGETS.fatG) / TARGETS.fatG).toBeLessThanOrEqual(0.1);
    expect(Math.abs(totals.carbsG - TARGETS.carbsG) / TARGETS.carbsG).toBeLessThanOrEqual(0.1);
    expect(meals).toHaveLength(4);
    for (const meal of meals) {
      expect(meal.items.length).toBeGreaterThan(0);
      for (const item of meal.items) {
        expect(item.portionGrams).toBeGreaterThan(0);
        expect(item.portionLabel).toMatch(/\d/);
      }
    }
  });

  it('puts every main meal in its own band, and the day in band, across seeds (S06 part 8)', () => {
    // The publish check: each option against its meal's target from `mealTargets`.
    for (const mealCount of [3, 4, 5] as const) {
      const goals = mealTargets(MEAL_TEMPLATES[mealCount], TARGETS);
      for (let n = 0; n < 20; n += 1) {
        const result = solveDay(1, TARGETS, CANDIDATES, config({ mealCount, seed: `fit-${n}` }));
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        const meals = result.value.meals;
        expect(withinBand(exact(meals.flatMap((m) => m.items)), TARGETS, config())).toBe(true);
        for (const meal of meals) {
          const goal = goals[meal.mealIndex];
          if (goal === undefined) throw new Error('fixture error: no goal');
          // This fixture's snack pool can't reach a snack's band; the seeded catalog's mostly can.
          if (meal.slot === 'snack') continue;
          expect(withinBand(exact(meal.items), goal, config())).toBe(true);
        }
      }
    }
  });
  it('is deterministic for the same seed and differs across seeds', () => {
    const a = solveDay(1, TARGETS, CANDIDATES, config());
    const b = solveDay(1, TARGETS, CANDIDATES, config());
    const c = solveDay(1, TARGETS, CANDIDATES, config({ seed: 'another-seed' }));
    expect(a).toEqual(b);
    expect(JSON.stringify(c)).not.toEqual(JSON.stringify(a));
  });

  it('supports 3-meal and 5-meal structures', () => {
    for (const mealCount of [3, 5] as const) {
      const result = solveDay(1, TARGETS, CANDIDATES, config({ mealCount }));
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.value.meals).toHaveLength(mealCount);
    }
  });

  it('never puts lunch/dinner proteins on breakfast', () => {
    for (let day = 1; day <= 7; day += 1) {
      const result = solveDay(day, TARGETS, CANDIDATES, config({ mealCount: 3, seed: `b-${day}` }));
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      const breakfast = result.value.meals.find((m) => m.slot === 'breakfast');
      expect(breakfast).toBeDefined();
      for (const item of breakfast?.items ?? []) {
        expect(['chicken', 'daal', 'fish']).not.toContain(item.foodId);
      }
    }
  });

  it('gives dinner a staple beside its protein and vegetable (owner ruling, S06 part 8)', () => {
    const byId = new Map(CANDIDATES.map((c) => [c.id, c]));
    for (let n = 0; n < 10; n += 1) {
      const result = solveDay(1, TARGETS, CANDIDATES, config({ mealCount: 3, seed: `din-${n}` }));
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      const dinner = result.value.meals.find((m) => m.slot === 'dinner');
      const groups = (dinner?.items ?? []).map((i) => byId.get(i.foodId)?.foodGroup);
      expect(groups).toContain('protein');
      expect(groups).toContain('staple');
      expect(groups).toContain('vegetable');
      expect(groups).not.toContain('beverage');
    }
  });

  it('never puts two foods of one name on a plate', () => {
    // Two catalog rows of one food (a migration and the seed both inserted breakfast foods).
    const twin = { ...CANDIDATES.find((c) => c.id === 'bran'), id: 'bran-twin' } as CandidateFood;
    for (let n = 0; n < 20; n += 1) {
      const result = solveDay(1, TARGETS, [...CANDIDATES, twin], config({ seed: `twin-${n}` }));
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      for (const meal of result.value.meals) {
        const names = meal.items.map((i) => i.foodName);
        expect(new Set(names).size).toBe(names.length);
      }
    }
  });

  it('gives a client without eggs or dairy a breakfast protein from the lunch pool', () => {
    const noEggOrDairy = CANDIDATES.filter((c) => c.id !== 'egg' && c.foodGroup !== 'dairy');
    const result = solveDay(1, TARGETS, noEggOrDairy, config({ mealCount: 3, seed: 'no-egg' }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const breakfast = result.value.meals.find((m) => m.slot === 'breakfast');
    expect(breakfast?.items.some((i) => ['chicken', 'daal', 'fish'].includes(i.foodId))).toBe(true);
  });
  it('can include fat on lunch', () => {
    let sawFat = false;
    for (let day = 1; day <= 14; day += 1) {
      const result = solveDay(
        day,
        TARGETS,
        CANDIDATES,
        config({ mealCount: 3, seed: `fat-${day}` }),
      );
      if (!result.ok) continue;
      const lunch = result.value.meals.find((m) => m.slot === 'lunch');
      const byId = new Map(CANDIDATES.map((c) => [c.id, c]));
      if (lunch?.items.some((i) => byId.get(i.foodId)?.foodGroup === 'fat')) {
        sawFat = true;
        break;
      }
    }
    expect(sawFat).toBe(true);
  });

  it('falls back to substitute groups when a pattern group is empty', () => {
    const noFruit = CANDIDATES.filter((f) => f.foodGroup !== 'fruit');
    const result = solveDay(1, TARGETS, noFruit, config({ mealCount: 4 }));
    expect(result.ok).toBe(true);
  });

  it('reuses foods when the pool is too small for full variety', () => {
    const tiny = [
      CANDIDATES.find((c) => c.id === 'egg'),
      CANDIDATES.find((c) => c.id === 'oats'),
      CANDIDATES.find((c) => c.id === 'coffee'),
      CANDIDATES.find((c) => c.id === 'chicken'),
      CANDIDATES.find((c) => c.id === 'roti'),
      CANDIDATES.find((c) => c.id === 'salad'),
      CANDIDATES.find((c) => c.id === 'oil'),
    ].flatMap((f) => (f ? [f] : []));
    const result = solveDay(1, TARGETS, tiny, config({ mealCount: 3 }));
    expect(result.ok).toBe(true);
  });

  it('errors NO_CANDIDATES when a group and all fallbacks are missing', () => {
    const onlyProtein = CANDIDATES.filter((f) => f.foodGroup === 'protein');
    const result = solveDay(1, TARGETS, onlyProtein, config({ mealCount: 3 }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('NO_CANDIDATES');
  });

  it('errors SOLVER_INFEASIBLE when portions cannot reach the targets', () => {
    const sparse: CandidateFood[] = [
      food(
        'lettuce',
        'protein',
        { kcal: 15, proteinG: 1.4, fatG: 0.2, carbsG: 2.9, fiberG: 1.3 },
        {
          allowedSlots: slots('breakfast', 'lunch', 'dinner'),
        },
      ),
      food(
        'cucumber',
        'staple',
        { kcal: 16, proteinG: 0.7, fatG: 0.1, carbsG: 3.6, fiberG: 0.5 },
        {
          allowedSlots: slots('breakfast', 'lunch'),
        },
      ),
      food(
        'celery',
        'vegetable',
        { kcal: 14, proteinG: 0.7, fatG: 0.2, carbsG: 3, fiberG: 1.6 },
        {
          allowedSlots: slots('lunch', 'dinner'),
        },
      ),
      food(
        'radish',
        'fruit',
        { kcal: 16, proteinG: 0.7, fatG: 0.1, carbsG: 3.4, fiberG: 1.6 },
        {
          allowedSlots: slots('snack'),
        },
      ),
      food(
        'sprouts',
        'fat',
        { kcal: 23, proteinG: 3, fatG: 0.2, carbsG: 2.1, fiberG: 1.9 },
        {
          allowedSlots: slots('lunch', 'snack'),
        },
      ),
      food(
        'water',
        'beverage',
        { kcal: 0, proteinG: 0, fatG: 0, carbsG: 0, fiberG: 0 },
        {
          allowedSlots: slots('breakfast'),
        },
      ),
    ];
    const result = solveDay(1, TARGETS, sparse, config({ mealCount: 4 }));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('SOLVER_INFEASIBLE');
      if (result.error.code === 'SOLVER_INFEASIBLE') {
        expect(result.error.bestErrorPct).toBeGreaterThan(0);
      }
    }
  });

  it('portions a food with no serving units in 100 g units', () => {
    const noUnits = food(
      'no-units-protein',
      'protein',
      { kcal: 150, proteinG: 20, fatG: 5, carbsG: 0, fiberG: 0 },
      { servingUnits: [], allowedSlots: slots('lunch') },
    );
    const pool = [noUnits, ...CANDIDATES.filter((c) => c.foodGroup !== 'protein')];
    const result = solveMeal(1, TARGETS, pool, config({ mealCount: 3, macroTolerancePct: 60 }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const item = result.value.items.find((i) => i.foodId === 'no-units-protein');
    expect(item?.portionLabel).toMatch(/ g$/);
    expect((item?.portionGrams ?? 0) % 50).toBe(0);
  });
  it('handles foods without serving units and zero-kcal foods', () => {
    const withOddities: CandidateFood[] = [
      ...CANDIDATES,
      food(
        'water-veg',
        'vegetable',
        { kcal: 0, proteinG: 0, fatG: 0, carbsG: 0, fiberG: 0 },
        {
          servingUnits: [],
          allowedSlots: slots('lunch', 'dinner'),
        },
      ),
    ];
    const result = solveDay(2, TARGETS, withOddities, config({ seed: 'oddity', mealCount: 3 }));
    expect(result.ok).toBe(true);
  });
});

describe('effectiveRank — slot-aware ranking (ADR-0015 D6 bug fix)', () => {
  it('prefers a food with a higher rankBySlot score for the slot actually being filled', () => {
    // 'zpreferred' ties with 3 other proteins on the flat rankScore (all
    // default to 1) but sorts alphabetically LAST among them — so on an
    // untouched tie (broken by id ascending), it would be the one candidate
    // always excluded from the top-3 pool pickCandidate draws from, never
    // selectable no matter the seed. rankBySlot.lunch must override that.
    const tiedProtein = (id: string) =>
      food(
        id,
        'protein',
        { kcal: 150, proteinG: 25, fatG: 5, carbsG: 0, fiberG: 0 },
        { allowedSlots: slots('lunch', 'dinner') },
      );
    const favored = food(
      'zpreferred',
      'protein',
      { kcal: 150, proteinG: 25, fatG: 5, carbsG: 0, fiberG: 0 },
      { allowedSlots: slots('lunch', 'dinner'), rankBySlot: { lunch: 5 } },
    );
    const staple = food(
      'rice',
      'staple',
      { kcal: 130, proteinG: 2.7, fatG: 0.3, carbsG: 28, fiberG: 0.4 },
      { allowedSlots: slots('lunch') },
    );
    const vegetable = food(
      'salad',
      'vegetable',
      { kcal: 25, proteinG: 1, fatG: 0.2, carbsG: 5, fiberG: 1.5 },
      { allowedSlots: slots('lunch', 'dinner') },
    );
    const fat = food(
      'oil',
      'fat',
      { kcal: 884, proteinG: 0, fatG: 100, carbsG: 0, fiberG: 0 },
      { servingUnits: [{ name: 'tbsp', grams: 13.5 }], allowedSlots: slots('lunch') },
    );
    const candidates = [
      tiedProtein('filler1'),
      tiedProtein('filler2'),
      tiedProtein('plain'),
      favored,
      staple,
      vegetable,
      fat,
    ];

    let sawFavored = 0;
    const trials = 20;
    for (let seed = 0; seed < trials; seed += 1) {
      const result = solveMeal(
        1,
        TARGETS,
        candidates,
        config({ seed: `rbs-${seed}`, macroTolerancePct: 60 }),
      );
      if (result.ok && result.value.items.some((i) => i.foodId === 'zpreferred')) sawFavored += 1;
    }
    // Without rankBySlot, alphabetical tie-breaking would exclude
    // 'zpreferred' from the top-3 pool on every single seed (0/20) — it can
    // only ever be picked because rankBySlot.lunch pulls it to the top.
    expect(sawFavored).toBeGreaterThan(0);
  });
});

describe('D1 — realistic portion ceilings across every meal slot', () => {
  // The shared, rich CANDIDATES fixture (multiple options per group) with
  // realistic ceilings applied to egg and chicken — proves the mechanism
  // against something representative of the real catalog, not an adversarial
  // narrow fixture where the hill-climb's macro-balancing can get stuck in a
  // local optimum before ever reaching a food's ceiling.
  const withCeilings: CandidateFood[] = CANDIDATES.map((f) => {
    if (f.id === 'egg') return { ...f, maxUnits: 3 }; // 3 pieces / 150g, not the old UNIT_MAX of 8 (400g)
    if (f.id === 'chicken') return { ...f, maxUnits: 3 }; // 3 pieces / 360g, not the old UNIT_MAX of 8 (960g)
    // A bulky, low-kcal-density staple explicitly allowed above 400g — proving
    // per-food ceilings are not bound to any universal cap in either
    // direction (unlike the rejected flat-400g option A).
    if (f.id === 'rice') return { ...f, maxUnits: 4 }; // 4 cups / 640g
    return f;
  });

  // 1.8x TARGETS — large enough that, under the old UNIT_MAX = 8 rule, the
  // solver would have pushed egg/chicken well past a realistic serving to
  // close the gap, while still comfortably solvable with a realistic catalog.
  const denseTarget: MacroTargets = {
    kcal: TARGETS.kcal * 1.8,
    proteinG: TARGETS.proteinG * 1.8,
    fatG: TARGETS.fatG * 1.8,
    carbsG: TARGETS.carbsG * 1.8,
    fiberG: TARGETS.fiberG * 1.8,
  };

  it('breakfast: never puts more than the realistic ceiling of egg in a single item', () => {
    const result = solveDay(
      1,
      denseTarget,
      withCeilings,
      config({ mealCount: 4, seed: 'd1-ceiling-1' }),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const eggItems = result.value.meals.flatMap((m) => m.items).filter((i) => i.foodId === 'egg');
    expect(eggItems.length).toBeGreaterThan(0);
    for (const item of eggItems) {
      expect(item.portionGrams).toBeLessThanOrEqual(150); // never the old ceiling of 400g
    }
  });

  it('lunch/dinner: the same ceiling mechanism applies to a lunch/dinner protein, not just breakfast', () => {
    const result = solveDay(
      1,
      denseTarget,
      withCeilings,
      config({ mealCount: 4, seed: 'd1-ceiling-2' }),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const chickenItems = result.value.meals
      .flatMap((m) => m.items)
      .filter((i) => i.foodId === 'chicken');
    expect(chickenItems.length).toBeGreaterThan(0);
    for (const item of chickenItems) {
      expect(item.portionGrams).toBeLessThanOrEqual(360); // never the old ceiling of 960g
    }
  });

  it('honours an explicit ceiling above 400 g on a bulky staple when the meal needs it', () => {
    // Rice is the only staple, allowed 4 cups (640 g): a flat 400 g cap would make this infeasible.
    const pool = withCeilings.filter((c) => c.foodGroup !== 'staple' || c.id === 'rice');
    const result = solveMeal(1, denseTarget, pool, config({ mealCount: 3, seed: 'bulky' }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const rice = result.value.items.filter((i) => i.foodId === 'rice');
    expect(rice.some((i) => i.portionGrams > 400)).toBe(true);
    for (const item of rice) expect(item.portionGrams).toBeLessThanOrEqual(640);
  });
  it('spreads a large share over a second staple rather than one oversized item', () => {
    const byId = new Map(withCeilings.map((c) => [c.id, c]));
    let sawSecondStaple = false;
    for (let n = 0; n < 10 && !sawSecondStaple; n += 1) {
      const result = solveDay(1, denseTarget, withCeilings, config({ seed: `spread-${n}` }));
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      sawSecondStaple = result.value.meals.some(
        (m) => m.items.filter((i) => byId.get(i.foodId)?.foodGroup === 'staple').length > 1,
      );
    }
    expect(sawSecondStaple).toBe(true);
  });
});

describe('solveMeal', () => {
  // Meal 1 of the default 3-meal template: lunch, share 0.47.

  it('solves one meal to its own share of the plan targets, within tolerance', () => {
    const result = solveMeal(1, TARGETS, CANDIDATES, config({ seed: 'meal-lunch' }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const goal = mealTargets(MEAL_TEMPLATES[3], TARGETS)[1];
    if (goal === undefined) throw new Error('fixture error: no lunch goal');
    expect(withinBand(exact(result.value.items), goal, config())).toBe(true);
    expect(result.value.slot).toBe('lunch');
    expect(result.value.mealIndex).toBe(1);
  });

  it('is deterministic for the same seed and mealIndex', () => {
    const a = solveMeal(1, TARGETS, CANDIDATES, config({ seed: 'meal-repeat' }));
    const b = solveMeal(1, TARGETS, CANDIDATES, config({ seed: 'meal-repeat' }));
    expect(a).toEqual(b);
  });

  it('avoids a food already used elsewhere that day when an alternative exists', () => {
    const result = solveMeal(
      1,
      TARGETS,
      CANDIDATES,
      config({ seed: 'meal-avoid-used' }),
      new Set(['chicken']),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.items.some((i) => i.foodId === 'chicken')).toBe(false);
  });

  it('errors NO_CANDIDATES when a group and all fallbacks are missing', () => {
    const onlyProtein = CANDIDATES.filter((f) => f.foodGroup === 'protein');
    const result = solveMeal(1, TARGETS, onlyProtein, config({ seed: 'meal-no-candidates' }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('NO_CANDIDATES');
  });

  it('errors SOLVER_INFEASIBLE when portions cannot reach the meal share of the targets', () => {
    const sparse: CandidateFood[] = [
      food(
        'lettuce',
        'protein',
        { kcal: 15, proteinG: 1.4, fatG: 0.2, carbsG: 2.9, fiberG: 1.3 },
        { allowedSlots: slots('lunch', 'dinner') },
      ),
      food(
        'cucumber',
        'staple',
        { kcal: 16, proteinG: 0.7, fatG: 0.1, carbsG: 3.6, fiberG: 0.5 },
        { allowedSlots: slots('lunch') },
      ),
      food(
        'celery',
        'vegetable',
        { kcal: 14, proteinG: 0.7, fatG: 0.2, carbsG: 3, fiberG: 1.6 },
        { allowedSlots: slots('lunch', 'dinner') },
      ),
      food(
        'sprouts',
        'fat',
        { kcal: 23, proteinG: 3, fatG: 0.2, carbsG: 2.1, fiberG: 1.9 },
        { allowedSlots: slots('lunch') },
      ),
    ];
    const result = solveMeal(1, TARGETS, sparse, config({ seed: 'meal-infeasible' }));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('SOLVER_INFEASIBLE');
      if (result.error.code === 'SOLVER_INFEASIBLE') {
        expect(result.error.bestErrorPct).toBeGreaterThan(0);
      }
    }
  });
});

describe('mealTargets', () => {
  const sum = (goals: readonly MacroTargets[], key: keyof MacroTargets) =>
    goals.reduce((t, g) => t + g[key], 0);

  it('sums to the day for kcal and every macro, for every default template', () => {
    for (const mealCount of [3, 4, 5] as const) {
      const goals = mealTargets(MEAL_TEMPLATES[mealCount], TARGETS);
      for (const key of ['kcal', 'proteinG', 'fatG', 'carbsG', 'fiberG'] as const) {
        expect(sum(goals, key)).toBeCloseTo(TARGETS[key], 6);
      }
      for (const [i, goal] of goals.entries()) {
        expect(goal.kcal).toBeCloseTo(TARGETS.kcal * (MEAL_TEMPLATES[mealCount][i]?.share ?? 0), 6);
      }
    }
  });

  it('gives each meal the equal share of every macro when no meal has a shape', () => {
    const goals = mealTargets(MEAL_TEMPLATES[3], TARGETS);
    expect(goals[1]?.proteinG).toBeCloseTo(TARGETS.proteinG * 0.47, 6);
    expect(goals[2]?.carbsG).toBeCloseTo(TARGETS.carbsG * 0.25, 6);
  });

  it("gives a snack its own macro shape and the main meals the rest of the day's macros", () => {
    const goals = mealTargets(MEAL_TEMPLATES[4], TARGETS);
    const snack = goals[2];
    const kcal = TARGETS.kcal * 0.12;
    expect(snack?.proteinG).toBeCloseTo((kcal * SNACK_MACRO_SHAPE.proteinPct) / 100 / 4, 6);
    expect(snack?.fatG).toBeCloseTo((kcal * SNACK_MACRO_SHAPE.fatPct) / 100 / 9, 6);
    expect(snack?.carbsG).toBeCloseTo((kcal * SNACK_MACRO_SHAPE.carbsPct) / 100 / 4, 6);
    // A cut's 32% protein day: the snack carries less, so lunch carries more than its share.
    expect(goals[1]?.proteinG ?? 0).toBeGreaterThan(TARGETS.proteinG * 0.35);
  });

  it('falls back to equal shares when the shaped meals would take more of a macro than the day has', () => {
    const lowCarb: MacroTargets = { kcal: 2000, proteinG: 200, fatG: 120, carbsG: 20, fiberG: 20 };
    const goals = mealTargets(MEAL_TEMPLATES[5], lowCarb);
    for (const [i, goal] of goals.entries()) {
      const share = MEAL_TEMPLATES[5][i]?.share ?? 0;
      expect(goal.carbsG).toBeCloseTo(lowCarb.carbsG * share, 6);
      expect(goal.proteinG).toBeCloseTo(lowCarb.proteinG * share, 6);
    }
  });

  it('falls back to equal shares when every meal has a shape', () => {
    const allShaped: MealTemplateEntry[] = [
      { slot: 'snack', share: 0.5, pattern: [], macroShape: SNACK_MACRO_SHAPE },
      { slot: 'snack', share: 0.5, pattern: [], macroShape: SNACK_MACRO_SHAPE },
    ];
    expect(mealTargets(allShaped, TARGETS)[0]?.proteinG).toBeCloseTo(TARGETS.proteinG / 2, 6);
  });

  it('throws on a template whose shares or shapes do not add up', () => {
    const lunch = (share: number): MealTemplateEntry => ({ slot: 'lunch', share, pattern: [] });
    expect(() => mealTargets([], TARGETS)).toThrow(/sum to 1/);
    expect(() => mealTargets([lunch(0.6), lunch(0.6)], TARGETS)).toThrow(/sum to 1/);
    expect(() => mealTargets([lunch(1), lunch(0)], TARGETS)).toThrow(/above 0/);
    const shaped = (shape: MealTemplateEntry['macroShape']): MealTemplateEntry[] => [
      lunch(0.5),
      { slot: 'snack', share: 0.5, pattern: [], ...(shape ? { macroShape: shape } : {}) },
    ];
    expect(() =>
      mealTargets(shaped({ proteinPct: 20, fatPct: 20, carbsPct: 20 }), TARGETS),
    ).toThrow(/sum to 100/);
    expect(() =>
      mealTargets(shaped({ proteinPct: -10, fatPct: 50, carbsPct: 60 }), TARGETS),
    ).toThrow(/0 or more/);
  });
});

describe('bandDeviation and withinBand', () => {
  const tol = { kcalTolerancePct: 5, macroTolerancePct: 10 };
  const target = { kcal: 1000, proteinG: 100, fatG: 50, carbsG: 100 };

  it('is the worst of kcal and the three macros, in units of their bands', () => {
    expect(bandDeviation(target, target, tol)).toBe(0);
    expect(bandDeviation({ ...target, kcal: 1050 }, target, tol)).toBeCloseTo(1, 9);
    expect(bandDeviation({ ...target, fatG: 60 }, target, tol)).toBeCloseTo(2, 9);
    expect(withinBand({ ...target, kcal: 1050, proteinG: 90 }, target, tol)).toBe(true);
    expect(withinBand({ ...target, carbsG: 111 }, target, tol)).toBe(false);
  });

  it('never counts a total whose target is 0 or less against it', () => {
    expect(withinBand({ ...target, fatG: 80 }, { ...target, fatG: 0 }, tol)).toBe(true);
  });
});

describe('kitchen inputs and fail-closed paths', () => {
  it('solves the template supplied in the config instead of MEAL_TEMPLATES', () => {
    const template: MealTemplateEntry[] = [
      { slot: 'lunch', share: 0.5, pattern: MEAL_TEMPLATES[3][1]?.pattern ?? [] },
      { slot: 'dinner', share: 0.5, pattern: MEAL_TEMPLATES[3][2]?.pattern ?? [] },
    ];
    const result = solveDay(1, TARGETS, CANDIDATES, config({ template, seed: 'kitchen' }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.meals.map((m) => m.slot)).toEqual(['lunch', 'dinner']);
    const goals = mealTargets(template, TARGETS);
    for (const meal of result.value.meals) {
      expect(withinBand(exact(meal.items), goals[meal.mealIndex] ?? TARGETS, config())).toBe(true);
    }
  });

  it('does not target a macro whose day target is 0', () => {
    const noCarbTarget: MacroTargets = { ...TARGETS, carbsG: 0 };
    const result = solveDay(1, noCarbTarget, CANDIDATES, config({ seed: 'no-carb-target' }));
    expect(result.ok).toBe(true);
  });

  it('errors NO_CANDIDATES naming the first choice of a required part with no foods', () => {
    const template: MealTemplateEntry[] = [
      {
        slot: 'lunch',
        share: 1,
        pattern: [{ choices: [{ group: 'beverage', slots: ['lunch'] }] }],
      },
    ];
    const result = solveDay(1, TARGETS, CANDIDATES, config({ template }));
    expect(result).toEqual({ ok: false, error: { code: 'NO_CANDIDATES', group: 'beverage' } });
  });

  it('throws on a pattern part with no choices (a template error, not a catalog gap)', () => {
    const template: MealTemplateEntry[] = [{ slot: 'lunch', share: 1, pattern: [{ choices: [] }] }];
    expect(() => solveDay(1, TARGETS, CANDIDATES, config({ template }))).toThrow(/no choices/);
  });

  it('is SOLVER_INFEASIBLE when a meal has no plate at all', () => {
    const template: MealTemplateEntry[] = [
      {
        slot: 'lunch',
        share: 1,
        pattern: [{ choices: [{ group: 'beverage', slots: ['lunch'] }], optional: true }],
      },
    ];
    const day = solveDay(1, TARGETS, CANDIDATES, config({ template }));
    expect(day.ok).toBe(false);
    if (!day.ok) expect(day.error).toMatchObject({ code: 'SOLVER_INFEASIBLE', bestErrorPct: 100 });
    const meal = solveMeal(0, TARGETS, CANDIDATES, config({ template }));
    expect(meal.ok).toBe(false);
    if (!meal.ok)
      expect(meal.error).toMatchObject({ code: 'SOLVER_INFEASIBLE', bestErrorPct: 100 });
  });

  it('throws RangeError for a meal index outside the template', () => {
    expect(() => solveMeal(3, TARGETS, CANDIDATES, config({ mealCount: 3 }))).toThrow(RangeError);
  });

  it('re-fits another meal so the day lands in band when one meal cannot reach its own', () => {
    // The snack can only be dates (all carbs), so it misses its band; lunch makes up the day.
    const template: MealTemplateEntry[] = [
      { slot: 'lunch', share: 0.8, pattern: MEAL_TEMPLATES[3][1]?.pattern ?? [] },
      {
        slot: 'snack',
        share: 0.2,
        pattern: [{ choices: [{ group: 'snack', slots: ['snack'] }] }],
      },
    ];
    const targets: MacroTargets = { kcal: 2000, proteinG: 90, fatG: 55, carbsG: 280, fiberG: 30 };
    const goals = mealTargets(template, targets);
    const result = solveDay(1, targets, CANDIDATES, config({ template, seed: 'repair' }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const [lunch, snack] = result.value.meals;
    expect(withinBand(exact(snack?.items ?? []), goals[1] ?? targets, config())).toBe(false);
    expect(withinBand(exact(lunch?.items ?? []), goals[0] ?? targets, config())).toBe(false);
    expect(
      withinBand(exact([...(lunch?.items ?? []), ...(snack?.items ?? [])]), targets, config()),
    ).toBe(true);
  });

  it('stops re-fitting once the day is in band, leaving later meals as they were', () => {
    const template: MealTemplateEntry[] = [
      {
        slot: 'snack',
        share: 0.2,
        pattern: [{ choices: [{ group: 'snack', slots: ['snack'] }] }],
      },
      { slot: 'lunch', share: 0.5, pattern: MEAL_TEMPLATES[3][1]?.pattern ?? [] },
      { slot: 'dinner', share: 0.3, pattern: MEAL_TEMPLATES[3][2]?.pattern ?? [] },
    ];
    const targets: MacroTargets = { kcal: 2000, proteinG: 90, fatG: 55, carbsG: 280, fiberG: 30 };
    const goals = mealTargets(template, targets);
    const result = solveDay(1, targets, CANDIDATES, config({ template, seed: 'repair-3' }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const [, , dinner] = result.value.meals;
    expect(withinBand(exact(result.value.meals.flatMap((m) => m.items)), targets, config())).toBe(
      true,
    );
    // Dinner was solved to its own band and not re-fitted.
    expect(withinBand(exact(dinner?.items ?? []), goals[2] ?? targets, config())).toBe(true);
  });

  // A kitchen of small-unit foods (15 g units, 16 steps each): the search space is far past any budget.
  const bigKitchen = (): CandidateFood[] => {
    const big: CandidateFood[] = [];
    const groups = [
      'protein',
      'staple',
      'vegetable',
      'fruit',
      'dairy',
      'fat',
      'snack',
      'beverage',
    ] as const;
    for (const [g, group] of groups.entries()) {
      for (let n = 0; n < 12; n += 1) {
        const k = g * 12 + n + 1;
        big.push(
          food(
            `${group}-${n}`,
            group,
            {
              kcal: 50 + ((k * 37) % 300),
              proteinG: (k * 13) % 30,
              fatG: (k * 7) % 20,
              carbsG: (k * 11) % 50,
              fiberG: 1,
            },
            { servingUnits: [{ name: 'g', grams: 15 }], maxUnits: 8 },
          ),
        );
      }
    }
    return big;
  };

  it('stops a search at the budget and fails closed rather than run on', () => {
    // With a tiny budget nothing is found: a closed failure, not a plan and not a long run.
    const result = solveWeek(
      TARGETS,
      bigKitchen(),
      config({ seed: 'budget', searchNodeBudget: 5_000 }),
      'rotating_template',
      2,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('SOLVER_INFEASIBLE');
      if (result.error.code === 'SOLVER_INFEASIBLE')
        expect(result.error.detail).toMatch(/budget spent/);
    }
    const meal = solveMeal(1, TARGETS, bigKitchen(), config({ searchNodeBudget: 10 }));
    expect(meal.ok).toBe(false);
    if (!meal.ok && meal.error.code === 'SOLVER_INFEASIBLE') {
      expect(meal.error.detail).toMatch(/budget spent/);
    }
  });

  it('says when a failure is the budget, not a proven dead end', () => {
    // The default budget runs out on this kitchen before a plate is found (pinned: deterministic).
    const result = solveDay(1, TARGETS, bigKitchen(), config({ seed: 'big' }));
    expect(result.ok).toBe(false);
    if (!result.ok && result.error.code === 'SOLVER_INFEASIBLE') {
      expect(result.error.detail).toMatch(/budget spent/);
    }
    // A pool that is simply too thin says nothing of a budget.
    const thin = solveMeal(
      1,
      TARGETS,
      CANDIDATES.filter((c) => c.foodGroup !== 'protein' || c.id === 'fish'),
      config({ seed: 'thin', macroTolerancePct: 5 }),
    );
    if (!thin.ok && thin.error.code === 'SOLVER_INFEASIBLE') {
      expect(thin.error.detail).not.toMatch(/budget/);
    }
  });
});

describe('solveWeek', () => {
  it('produces 7 identical daily-template days from one solve', () => {
    const result = solveWeek(TARGETS, CANDIDATES, config({ mealCount: 3 }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toHaveLength(7);
    const signatures = result.value.map((d) =>
      d.meals.flatMap((m) => m.items.map((i) => `${i.foodId}:${i.portionGrams}`)).join('|'),
    );
    expect(new Set(signatures).size).toBe(1);
    expect(result.value.map((d) => d.day)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('rotating_template: produces exactly templateCount distinct days, not 1 and not 7, deterministically', () => {
    const cfg = config({ mealCount: 4, seed: 'd5-rotation' });
    const first = solveWeek(TARGETS, CANDIDATES, cfg, 'rotating_template', 3);
    const second = solveWeek(TARGETS, CANDIDATES, cfg, 'rotating_template', 3);
    expect(first.ok && second.ok).toBe(true);
    if (!first.ok || !second.ok) return;

    expect(first.value).toHaveLength(7);
    const signature = (day: (typeof first.value)[number]) =>
      day.meals.flatMap((m) => m.items.map((i) => `${i.foodId}:${i.portionGrams}`)).join('|');
    const distinctDays = new Set(first.value.map(signature));
    expect(distinctDays.size).toBe(3); // exactly templateCount, not 1 (daily_template) and not 7

    // Same seed + config ⇒ identical week, every time.
    expect(second.value.map(signature)).toEqual(first.value.map(signature));

    // Every day still meets the same tolerance daily_template already guarantees.
    for (const day of first.value) {
      expect(Math.abs(day.totals.kcal - TARGETS.kcal) / TARGETS.kcal).toBeLessThanOrEqual(0.05);
    }
    expect(first.value.map((d) => d.day)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('rotating_template: clamps templateCount into 1–7 and defaults to 3 when omitted', () => {
    const cfg = config({ mealCount: 3, seed: 'd5-default' });
    const defaulted = solveWeek(TARGETS, CANDIDATES, cfg, 'rotating_template');
    const explicit3 = solveWeek(TARGETS, CANDIDATES, cfg, 'rotating_template', 3);
    expect(defaulted).toEqual(explicit3);

    const clampedHigh = solveWeek(TARGETS, CANDIDATES, cfg, 'rotating_template', 99);
    const explicit7 = solveWeek(TARGETS, CANDIDATES, cfg, 'rotating_template', 7);
    expect(clampedHigh).toEqual(explicit7);
  });

  it('daily_template is unaffected by the new weekMode parameter (default, unchanged behavior)', () => {
    const withoutMode = solveWeek(
      TARGETS,
      CANDIDATES,
      config({ mealCount: 3, seed: 'd5-unchanged' }),
    );
    const withDefaultMode = solveWeek(
      TARGETS,
      CANDIDATES,
      config({ mealCount: 3, seed: 'd5-unchanged' }),
      'daily_template',
    );
    expect(withoutMode).toEqual(withDefaultMode);
  });

  it('reproduces the same template for the same seed', () => {
    const a = solveWeek(TARGETS, CANDIDATES, config({ mealCount: 3, seed: 'tpl' }));
    const b = solveWeek(TARGETS, CANDIDATES, config({ mealCount: 3, seed: 'tpl' }));
    expect(a.ok && b.ok).toBe(true);
    if (!a.ok || !b.ok) return;
    expect(a.value[0]?.meals).toEqual(b.value[0]?.meals);
  });

  it('propagates NO_CANDIDATES without recovery retries', () => {
    const onlyProtein = CANDIDATES.filter((f) => f.foodGroup === 'protein');
    const result = solveWeek(TARGETS, onlyProtein, config({ mealCount: 3 }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('NO_CANDIDATES');
  });

  it('rotating_template: propagates NO_CANDIDATES from any template attempt', () => {
    const onlyProtein = CANDIDATES.filter((f) => f.foodGroup === 'protein');
    const result = solveWeek(
      TARGETS,
      onlyProtein,
      config({ mealCount: 3 }),
      'rotating_template',
      3,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('NO_CANDIDATES');
  });

  it('exhausts recovery and returns SOLVER_INFEASIBLE for an impossible pool', () => {
    // Same low-calorie pool as the solveDay infeasible case — enough groups to
    // construct meals, but portions can never hit TARGETS even after recovery.
    const sparse: CandidateFood[] = [
      food(
        'lettuce',
        'protein',
        { kcal: 15, proteinG: 1.4, fatG: 0.2, carbsG: 2.9, fiberG: 1.3 },
        { allowedSlots: slots('breakfast', 'lunch', 'dinner') },
      ),
      food(
        'cucumber',
        'staple',
        { kcal: 16, proteinG: 0.7, fatG: 0.1, carbsG: 3.6, fiberG: 0.5 },
        { allowedSlots: slots('breakfast', 'lunch') },
      ),
      food(
        'celery',
        'vegetable',
        { kcal: 14, proteinG: 0.7, fatG: 0.2, carbsG: 3, fiberG: 1.6 },
        { allowedSlots: slots('lunch', 'dinner') },
      ),
      food(
        'radish',
        'fruit',
        { kcal: 16, proteinG: 0.7, fatG: 0.1, carbsG: 3.4, fiberG: 1.6 },
        { allowedSlots: slots('snack') },
      ),
      food(
        'sprouts',
        'fat',
        { kcal: 23, proteinG: 3, fatG: 0.2, carbsG: 2.1, fiberG: 1.9 },
        { allowedSlots: slots('lunch', 'snack') },
      ),
      food(
        'water',
        'beverage',
        { kcal: 0, proteinG: 0, fatG: 0, carbsG: 0, fiberG: 0 },
        { allowedSlots: slots('breakfast') },
      ),
    ];
    const result = solveWeek(TARGETS, sparse, config({ mealCount: 4, seed: 'impossible-week' }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('SOLVER_INFEASIBLE');
  });
});

describe('solveWeek: the options of a rotating template', () => {
  const PLAIN = { kcal: 200, proteinG: 20, fatG: 8, carbsG: 12, fiberG: 2 };
  const LUNCH_TARGETS: MacroTargets = {
    kcal: 400,
    proteinG: 40,
    fatG: 16,
    carbsG: 24,
    fiberG: 4,
  };
  const ONE_FOOD_LUNCH: readonly MealTemplateEntry[] = [
    {
      slot: 'lunch',
      share: 1,
      pattern: [{ choices: [{ group: 'protein', slots: ['lunch'] }] }],
    },
  ];
  const TWO_FOOD_LUNCH: readonly MealTemplateEntry[] = [
    {
      slot: 'lunch',
      share: 1,
      pattern: [
        { choices: [{ group: 'protein', slots: ['lunch'] }] },
        { choices: [{ group: 'staple', slots: ['lunch'] }] },
      ],
    },
  ];
  const FAVOURITE = { rankScore: 1_000_000 };
  const SEEDS = Array.from({ length: 20 }, (_, n) => `options-${n}`);

  const optionsOf = (
    count: number,
    foods: readonly CandidateFood[],
    over: Partial<SolverConfig>,
    targets = LUNCH_TARGETS,
  ): SolvedDay[] => {
    const week = solveWeek(targets, foods, config(over), 'rotating_template', count);
    if (!week.ok) throw new Error(`no week: ${JSON.stringify(week.error)}`);
    return week.value.slice(0, count);
  };
  const foodsIn = (day: SolvedDay | undefined, mealIndex = 0): string[] =>
    (day?.meals[mealIndex]?.items ?? []).map((item) => item.foodId);

  const NUTRIENTS = ['kcal', 'proteinG', 'fatG', 'carbsG'] as const;
  const deviations = (day: SolvedDay, targets: MacroTargets, cfg: SolverConfig): number[] => {
    const goals = mealTargets(cfg.template ?? MEAL_TEMPLATES[cfg.mealCount], targets);
    const none = { kcal: 0, proteinG: 0, fatG: 0, carbsG: 0 };
    return day.meals.flatMap((meal, i) =>
      NUTRIENTS.map((nutrient) =>
        bandDeviation(exact(meal.items), { ...none, [nutrient]: goals[i]?.[nutrient] ?? 0 }, cfg),
      ),
    );
  };

  it.each([2, 3])('makes %i different meals when that many fit', (count) => {
    const foods = [
      food('first', 'protein', PLAIN, FAVOURITE),
      food('second', 'protein', PLAIN),
      food('third', 'protein', PLAIN),
    ];
    for (const seed of SEEDS) {
      const meals = optionsOf(count, foods, { template: ONE_FOOD_LUNCH, seed }).map((day) =>
        foodsIn(day).join(),
      );
      expect(new Set(meals).size).toBe(count);
    }
  });

  it('changes the main food rather than only the side when both fit', () => {
    const foods = [
      food('main-1', 'protein', PLAIN, FAVOURITE),
      food('main-2', 'protein', PLAIN),
      food('side-1', 'staple', PLAIN, FAVOURITE),
      food('side-2', 'staple', PLAIN),
    ];
    for (const seed of SEEDS) {
      const [a, b] = optionsOf(2, foods, { template: TWO_FOOD_LUNCH, seed });
      expect(foodsIn(b)[0]).not.toBe(foodsIn(a)[0]);
    }
  });

  it('changes the side when only one main food fits', () => {
    const foods = [
      food('main', 'protein', PLAIN),
      food('side-1', 'staple', PLAIN, FAVOURITE),
      food('side-2', 'staple', PLAIN),
    ];
    for (const seed of SEEDS) {
      const [a, b] = optionsOf(2, foods, { template: TWO_FOOD_LUNCH, seed });
      expect(foodsIn(b)).not.toEqual(foodsIn(a));
    }
  });

  it('does not count a second catalog row of the same food as a different meal', () => {
    const foods = [
      food('row-1', 'protein', PLAIN, { ...FAVOURITE, name: 'Paneer' }),
      food('row-2', 'protein', PLAIN, { ...FAVOURITE, name: ' paneer ' }),
      food('other', 'protein', PLAIN),
    ];
    for (const seed of SEEDS) {
      expect(foodsIn(optionsOf(2, foods, { template: ONE_FOOD_LUNCH, seed })[1])).toEqual([
        'other',
      ]);
    }
  });

  const isAsMadeAlone = (
    option: SolvedDay | undefined,
    over: Partial<SolverConfig>,
    foods: CandidateFood[],
  ) => expect({ ok: true, value: option }).toEqual(solveDay(2, LUNCH_TARGETS, foods, config(over)));

  it('leaves an option alone when none of its meals repeats an earlier one', () => {
    const foods = [
      food('main-1', 'protein', PLAIN, FAVOURITE),
      food('main-2', 'protein', PLAIN),
      food('side-1', 'staple', PLAIN),
      food('side-2', 'staple', PLAIN),
    ];
    let alreadyDifferent = 0;
    for (const seed of SEEDS) {
      const over = { template: TWO_FOOD_LUNCH, seed };
      const [a] = optionsOf(1, foods, over);
      const alone = solveDay(2, LUNCH_TARGETS, foods, config(over));
      if (!alone.ok || foodsIn(alone.value).join() === foodsIn(a).join()) continue;
      alreadyDifferent += 1;
      isAsMadeAlone(optionsOf(2, foods, over)[1], over, foods);
    }
    expect(alreadyDifferent).toBeGreaterThan(3);
  });

  it('keeps the first try when a second one repeats as many meals', () => {
    const half = { servingUnits: [{ name: 'serving', grams: 50 }], maxUnits: 2 };
    const foods = [
      food('breakfast', 'protein', PLAIN, { ...half, allowedSlots: slots('breakfast') }),
      ...['lunch-1', 'lunch-2', 'lunch-3'].map((id) =>
        food(id, 'protein', PLAIN, { ...half, allowedSlots: slots('lunch') }),
      ),
    ];
    const template: MealTemplateEntry[] = (['breakfast', 'lunch'] as const).map((slot) => ({
      slot,
      share: 0.5,
      pattern: [{ choices: [{ group: 'protein', slots: [slot] }] }],
    }));
    let lunchDiffered = 0;
    for (const seed of SEEDS) {
      const over = { template, seed };
      const [a] = optionsOf(1, foods, over);
      const alone = solveDay(2, LUNCH_TARGETS, foods, config(over));
      if (!alone.ok || foodsIn(alone.value, 1).join() === foodsIn(a, 1).join()) continue;
      lunchDiffered += 1;
      isAsMadeAlone(optionsOf(2, foods, over)[1], over, foods);
    }
    expect(lunchDiffered).toBeGreaterThan(3);
  });

  it('takes the second try of a meal that repeats nothing in either try', () => {
    const half = { servingUnits: [{ name: 'serving', grams: 50 }], maxUnits: 2 };
    const inSlot = (slot: MealSlot, id: string, over = {}) =>
      food(id, 'protein', PLAIN, { ...half, allowedSlots: slots(slot), ...over });
    const foods = [
      ...['breakfast-1', 'breakfast-2', 'breakfast-3'].map((id) => inSlot('breakfast', id)),
      inSlot('lunch', 'lunch', FAVOURITE),
      inSlot('lunch', 'other-lunch'),
    ];
    const template: MealTemplateEntry[] = (['breakfast', 'lunch'] as const).map((slot) => ({
      slot,
      share: 0.5,
      pattern: [{ choices: [{ group: 'protein', slots: [slot] }] }],
    }));
    let breakfastChanged = 0;
    for (const seed of SEEDS) {
      const over = { template, seed };
      const [a, b] = optionsOf(2, foods, over);
      const alone = solveDay(2, LUNCH_TARGETS, foods, config(over));
      if (!alone.ok || foodsIn(alone.value)[0] === foodsIn(a)[0]) continue;
      expect(foodsIn(b)[0]).not.toBe(foodsIn(a)[0]);
      expect(foodsIn(b, 1)).toEqual(['other-lunch']);
      if (foodsIn(b)[0] !== foodsIn(alone.value)[0]) breakfastChanged += 1;
    }
    expect(breakfastChanged).toBeGreaterThan(1);
  });

  it('keeps the only meal that fits', () => {
    const foods = [food('only', 'protein', PLAIN)];
    const [a, b] = optionsOf(2, foods, { template: ONE_FOOD_LUNCH });
    expect(b?.meals).toEqual(a?.meals);
  });

  describe('when no snack is in range', () => {
    const LUNCH_AND_SNACK: readonly MealTemplateEntry[] = [
      {
        slot: 'lunch',
        share: 0.8,
        pattern: [{ choices: [{ group: 'protein', slots: ['lunch'] }] }],
      },
      {
        slot: 'snack',
        share: 0.2,
        pattern: [{ choices: [{ group: 'snack', slots: ['snack'] }] }],
      },
    ];
    const DAY: MacroTargets = { kcal: 2000, proteinG: 200, fatG: 80, carbsG: 120, fiberG: 20 };
    const snack = (id: string, proteinG: number, over: Partial<CandidateFood['per100g']> = {}) =>
      food(
        id,
        'snack',
        { kcal: 400, proteinG, fatG: 16, carbsG: 24, fiberG: 2, ...over },
        { maxUnits: 1, allowedSlots: slots('snack') },
      );
    const lunch = food('lunch', 'protein', PLAIN, {
      servingUnits: [{ name: 'serving', grams: 100 }],
      maxUnits: 8,
      allowedSlots: slots('lunch'),
    });

    it('takes another snack that is just as close', () => {
      const foods = [snack('closest', 35), snack('just-as-close', 35), lunch];
      const [a, b] = optionsOf(2, foods, { template: LUNCH_AND_SNACK }, DAY);
      expect(foodsIn(a, 1)).toEqual(['closest']);
      expect(foodsIn(b, 1)).toEqual(['just-as-close']);
    });

    it('repeats the closest snack rather than take one a little further off', () => {
      const foods = [snack('closest', 35), snack('further', 34.9), lunch];
      const [a, b] = optionsOf(2, foods, { template: LUNCH_AND_SNACK }, DAY);
      expect(foodsIn(a, 1)).toEqual(['closest']);
      expect(foodsIn(b, 1)).toEqual(['closest']);
    });

    it('keeps the first try when another lunch would push the snack much further off', () => {
      const foods = [
        snack('closest', 35),
        snack('far', 60),
        { ...lunch, ...FAVOURITE },
        {
          ...lunch,
          id: 'lean-lunch',
          name: 'lean-lunch',
          per100g: { ...PLAIN, proteinG: 18.05 },
        },
      ];
      for (const seed of SEEDS) {
        const [a, b] = optionsOf(2, foods, { template: LUNCH_AND_SNACK, seed }, DAY);
        expect(foodsIn(a, 1)).toEqual(['closest']);
        expect(b?.meals).toEqual(a?.meals);
      }
    });

    it('repeats the closest snack rather than take another nutrient out of range', () => {
      const foods = [snack('closest', 35), snack('too-many-carbs', 40, { carbsG: 27 }), lunch];
      const [a, b] = optionsOf(2, foods, { template: LUNCH_AND_SNACK }, DAY);
      expect(foodsIn(a, 1)).toEqual(['closest']);
      expect(foodsIn(b, 1)).toEqual(['closest']);
    });

    it('passes over a snack that is just as close but moves a second nutrient further off', () => {
      const foods = [
        snack('closest', 34, { fatG: 17.8 }),
        snack('fattier', 34, { fatG: 18 }),
        snack('just-as-close', 34, { fatG: 17.8 }),
        lunch,
      ];
      const [a, b] = optionsOf(2, foods, { template: LUNCH_AND_SNACK }, DAY);
      expect(foodsIn(a, 1)).toEqual(['closest']);
      expect(foodsIn(b, 1)).toEqual(['just-as-close']);
    });

    it('never moves the kcal of a snack out of range because its fat was already off', () => {
      const foods = [
        snack('fatty', 35, { fatG: 23 }),
        snack('fatty-and-bigger', 37, { fatG: 23.5, kcal: 440 }),
        { ...lunch, ...FAVOURITE },
        { ...lunch, id: 'lean-lunch', name: 'lean-lunch', per100g: { ...PLAIN, proteinG: 18.05 } },
      ];
      for (const seed of SEEDS) {
        const [a, b] = optionsOf(2, foods, { template: LUNCH_AND_SNACK, seed }, DAY);
        expect(foodsIn(a, 1)).toEqual(['fatty']);
        expect(b?.meals).toEqual(a?.meals);
      }
    });

    it('keeps only the snack of the first try when only the snack would be too far off', () => {
      const template: MealTemplateEntry[] = [
        ...(['breakfast', 'lunch'] as const).map((slot) => ({
          slot,
          share: 0.4,
          pattern: [{ choices: [{ group: 'protein' as const, slots: [slot] }] }],
        })),
        {
          slot: 'snack',
          share: 0.2,
          pattern: [{ choices: [{ group: 'snack', slots: ['snack'] }] }],
        },
      ];
      const lean = { ...PLAIN, proteinG: 18.05 };
      const foods = [
        food('lean-breakfast', 'protein', lean, {
          ...FAVOURITE,
          maxUnits: 4,
          allowedSlots: slots('breakfast'),
        }),
        food('breakfast', 'protein', PLAIN, { maxUnits: 4, allowedSlots: slots('breakfast') }),
        food('lean-lunch', 'protein', lean, { maxUnits: 4, allowedSlots: slots('lunch') }),
        snack('closest', 35, { carbsG: 27 }),
        snack('high-protein', 60),
      ];
      for (const seed of SEEDS) {
        const [a, b] = optionsOf(2, foods, { template, seed }, DAY);
        expect([0, 1, 2].flatMap((i) => foodsIn(a, i))).toEqual([
          'lean-breakfast',
          'lean-lunch',
          'high-protein',
        ]);
        expect([0, 1, 2].flatMap((i) => foodsIn(b, i))).toEqual([
          'breakfast',
          'lean-lunch',
          'high-protein',
        ]);
        expect(b?.totals.kcal).toBe(DAY.kcal);
      }
    });

    it('keeps a snack that already differed when the second try brings the earlier one back', () => {
      const template: MealTemplateEntry[] = [
        {
          slot: 'snack',
          share: 0.2,
          pattern: [{ choices: [{ group: 'snack', slots: ['snack'] }] }],
        },
        ...(['lunch', 'dinner'] as const).map((slot) => ({
          slot,
          share: 0.4,
          pattern: [{ choices: [{ group: 'protein' as const, slots: [slot] }] }],
        })),
      ];
      const main = (slot: MealSlot, id: string, proteinG: number, fatG: number, over = {}) =>
        food(
          id,
          'protein',
          { kcal: 800, proteinG, fatG, carbsG: 48, fiberG: 2 },
          { maxUnits: 1, allowedSlots: slots(slot), ...over },
        );
      const foods = [
        snack('exact', 40),
        snack('lean', 39),
        snack('rich', 43.9, { fatG: 17.5 }),
        main('lunch', 'lunch', 80, 32, FAVOURITE),
        main('lunch', 'rich-lunch', 87.9, 35.1),
        main('dinner', 'fatty-dinner', 88.4, 36.8),
        main('dinner', 'low-fat-dinner', 88.4, 27.2),
      ];
      let snackDiffered = 0;
      for (const seed of Array.from({ length: 100 }, (_, n) => `options-${n}`)) {
        const over = { template, seed };
        const [a] = optionsOf(1, foods, over, DAY);
        const alone = solveDay(2, DAY, foods, config(over));
        if (!alone.ok || foodsIn(a)[0] !== 'exact' || foodsIn(alone.value)[0] !== 'lean') continue;
        snackDiffered += 1;
        const b = optionsOf(2, foods, over, DAY)[1];
        expect([0, 1, 2].flatMap((i) => foodsIn(alone.value, i))).toEqual([
          'lean',
          'lunch',
          'fatty-dinner',
        ]);
        expect([0, 1, 2].flatMap((i) => foodsIn(b, i))).toEqual([
          'lean',
          'rich-lunch',
          'low-fat-dinner',
        ]);
      }
      expect(snackDiffered).toBeGreaterThan(3);
    });
  });

  describe('within the search budget', () => {
    const foods = [
      food('first', 'protein', PLAIN, FAVOURITE),
      food('second', 'protein', PLAIN),
      food('third', 'protein', PLAIN),
    ];
    const PORTIONS_UP_TO_TARGET = 4;
    const STEPS_PER_OPTION = 1 + foods.length * PORTIONS_UP_TO_TARGET;
    const mealsWith = (searchNodeBudget: number) =>
      optionsOf(3, foods, { template: ONE_FOOD_LUNCH, searchNodeBudget }).map((day) =>
        foodsIn(day).join(),
      );

    it('makes every option before it looks for a different one', () => {
      expect(mealsWith(3 * STEPS_PER_OPTION)).toEqual(['first', 'first', 'first']);
    });

    it('drops a second try that the budget cut short', () => {
      expect(mealsWith(4 * STEPS_PER_OPTION - 1)).toEqual(['first', 'first', 'first']);
    });

    it('spends at most one more try per later option', () => {
      expect(new Set(mealsWith(5 * STEPS_PER_OPTION + 1)).size).toBe(3);
    });
  });

  it('holds every rule of a single day, for 2 and 3 options (property)', () => {
    const macros = fc.record({
      kcal: fc.integer({ min: 40, max: 400 }),
      proteinG: fc.integer({ min: 0, max: 35 }),
      fatG: fc.integer({ min: 0, max: 25 }),
      carbsG: fc.integer({ min: 0, max: 50 }),
      fiberG: fc.constant(1),
    });
    const extra = fc.record({
      group: fc.constantFrom('protein', 'staple', 'vegetable', 'fruit', 'dairy', 'fat', 'snack'),
      per100g: macros,
      unitGrams: fc.constantFrom(30, 50, 100),
      maxUnits: fc.constantFrom(1, 2),
      allergenTags: fc.constantFrom([], ['milk'], ['egg']),
    } as const);
    let solvedWeeks = 0;
    let changedOptions = 0;
    fc.assert(
      fc.property(
        fc.array(extra, { minLength: 0, maxLength: 3 }),
        fc.constantFrom(2, 3),
        fc.constantFrom(3, 4),
        fc.integer({ min: 1500, max: 3000 }),
        fc.string({ minLength: 1, maxLength: 8 }),
        (extras, count, mealCount, kcal, seed) => {
          const targets: MacroTargets = {
            kcal,
            proteinG: (kcal * 0.3) / 4,
            fatG: (kcal * 0.3) / 9,
            carbsG: (kcal * 0.4) / 4,
            fiberG: 30,
          };
          const catalog = [
            ...CANDIDATES,
            ...extras.map((e, n) =>
              food(`extra-${n}`, e.group, e.per100g, {
                servingUnits: [{ name: 'unit', grams: e.unitGrams }],
                maxUnits: e.maxUnits,
                allergenTags: e.allergenTags,
              }),
            ),
          ];
          const allowed = catalog.filter((f) => !f.allergenTags.includes('milk'));
          const cfg = config({ mealCount, seed });
          const solve = () =>
            solveWeek(
              targets,
              allowed,
              { ...cfg, searchNodeBudget: count * 2_000_000 },
              'rotating_template',
              count,
            );
          const week = solve();
          expect(solve()).toEqual(week);

          const singles = Array.from({ length: count }, (_, i) =>
            solveDay(i + 1, targets, allowed, cfg),
          );
          if (singles.every((single) => single.ok)) expect(week.ok).toBe(true);
          if (!week.ok) return;
          solvedWeeks += 1;

          const byId = new Map(catalog.map((f) => [f.id, f]));
          const options = week.value.slice(0, count);
          for (const [i, option] of options.entries()) {
            const single = singles[i];
            if (single?.ok && JSON.stringify(single.value) !== JSON.stringify(option)) {
              expect(i).toBeGreaterThan(0);
              changedOptions += 1;
            }
            if (single?.ok) {
              const furthestOff = deviations(single.value, targets, cfg).map((d) =>
                d <= 1 ? 1 : d + 0.5,
              );
              for (const [n, deviation] of deviations(option, targets, cfg).entries()) {
                expect(deviation).toBeLessThanOrEqual((furthestOff[n] ?? 0) + 1e-6);
              }
            }
            const items = option.meals.flatMap((meal) => meal.items);
            expect(withinBand(exact(items), targets, cfg)).toBe(true);
            expect(assertNoRestrictedFoods(items, byId, ['milk']).ok).toBe(true);
            for (const meal of option.meals) {
              const ids = meal.items.map((item) => item.foodId);
              expect(ids.length).toBeGreaterThan(0);
              expect(new Set(ids).size).toBe(ids.length);
            }
            for (const item of items) {
              const source = byId.get(item.foodId);
              const unit = source?.servingUnits[0]?.grams ?? 0;
              const units = Number.parseFloat(item.portionLabel);
              expect(units * 2).toBe(Math.round(units * 2));
              expect(units).toBeGreaterThanOrEqual(0.5);
              expect(units).toBeLessThanOrEqual(source?.maxUnits ?? 8);
              expect(Math.abs(item.portionGrams - units * unit)).toBeLessThanOrEqual(0.5);
            }
          }
        },
      ),
      { numRuns: 40, seed: 20261230 },
    );
    expect(solvedWeeks).toBeGreaterThan(15);
    expect(changedOptions).toBeGreaterThan(15);
  }, 60_000);
});

describe('assertNoRestrictedFoods (independent second allergen check)', () => {
  const foodsById = new Map(CANDIDATES.map((f) => [f.id, { allergenTags: f.allergenTags }]));

  it('passes a clean plan', () => {
    const result = assertNoRestrictedFoods([{ foodId: 'chicken' }, { foodId: 'rice' }], foodsById, [
      'peanut',
    ]);
    expect(result).toEqual({ ok: true, value: true });
  });

  it('passes a food whose allergen tags are all unrestricted', () => {
    const result = assertNoRestrictedFoods([{ foodId: 'almonds' }], foodsById, ['peanut']);
    expect(result).toEqual({ ok: true, value: true });
  });

  it('rejects any item carrying a restricted allergen tag', () => {
    const result = assertNoRestrictedFoods(
      [{ foodId: 'chicken' }, { foodId: 'almonds' }],
      foodsById,
      ['tree_nut'],
    );
    expect(result).toEqual({
      ok: false,
      error: { code: 'RESTRICTED_FOOD_PRESENT', foodId: 'almonds', allergen: 'tree_nut' },
    });
  });

  it('rejects unknown foods outright (fail closed)', () => {
    const result = assertNoRestrictedFoods([{ foodId: 'mystery' }], foodsById, []);
    expect(result.ok).toBe(false);
  });
});
