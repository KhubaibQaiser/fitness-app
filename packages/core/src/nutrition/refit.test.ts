import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { computeTargets } from './layer1';
import {
  bandDeviation,
  DEFAULT_SOLVER_CONFIG,
  MEAL_TEMPLATES,
  mealTargets,
  portionMacros,
  refitMeal,
  solveDay,
  withinBand,
  type CandidateFood,
  type FoodGroup,
  type MealSlot,
  type RefitError,
  type RefitGap,
} from './solver';
import { type MacroTargets } from './types';

type SeedRow = readonly [
  name: string,
  foodGroup: FoodGroup,
  unit: string,
  unitGrams: number,
  maxUnits: number | undefined,
  per100g: readonly [kcal: number, proteinG: number, fatG: number, carbsG: number, fiberG: number],
];

const SEED_ROWS: readonly SeedRow[] = [
  ['Chicken breast (skinless, cooked)', 'protein', 'piece', 120, 3, [165, 31, 3.6, 0, 0]],
  ['Beef qeema (lean, cooked)', 'protein', 'cup', 150, 3, [250, 26, 17, 0, 0]],
  ['Daal masoor (cooked)', 'protein', 'cup', 200, undefined, [116, 9, 0.4, 20, 8]],
  ['Daal chana (cooked)', 'protein', 'cup', 200, undefined, [164, 8.9, 2.6, 27, 8]],
  ['Roti (whole wheat)', 'staple', 'roti', 40, undefined, [264, 9, 4, 51, 7]],
  ['White rice (cooked)', 'staple', 'cup', 160, 3, [130, 2.7, 0.3, 28, 0.4]],
  ['Brown rice (cooked)', 'staple', 'cup', 195, undefined, [111, 2.6, 0.9, 23, 1.8]],
  ['Egg (whole, boiled)', 'protein', 'piece', 50, 3, [155, 13, 11, 1.1, 0]],
  ['Egg scrambled', 'protein', 'serving', 100, undefined, [166, 11, 12, 2, 0]],
  ['Omelette', 'protein', 'omelette', 120, undefined, [154, 11, 12, 0.6, 0]],
  ['Greek yogurt (plain)', 'dairy', 'cup', 245, undefined, [59, 10, 0.4, 3.6, 0]],
  ['Granola yogurt bowl', 'dairy', 'bowl', 250, undefined, [120, 8, 3.5, 16, 2]],
  ['Bran bread', 'staple', 'slice', 35, undefined, [247, 13, 3.5, 41, 7]],
  ['Black coffee', 'beverage', 'cup', 240, undefined, [2, 0.1, 0, 0, 0]],
  ['Green tea', 'beverage', 'cup', 240, undefined, [1, 0, 0, 0, 0]],
  ['Chai with stevia', 'beverage', 'cup', 200, undefined, [18, 1, 0.8, 1.5, 0]],
  ['Milk (full fat)', 'dairy', 'glass', 250, undefined, [61, 3.2, 3.3, 4.8, 0]],
  ['Paneer', 'dairy', 'cube', 30, undefined, [265, 18, 21, 1.2, 0]],
  ['Chapli kebab', 'protein', 'piece', 100, undefined, [280, 16, 22, 6, 1]],
  ['Tilapia fillet (cooked)', 'protein', 'fillet', 115, undefined, [96, 20, 1.7, 0, 0]],
  ['Chicken karahi', 'protein', 'serving', 200, undefined, [190, 17, 12, 3, 0.5]],
  ['Aloo sabzi', 'vegetable', 'serving', 150, undefined, [90, 2, 4.5, 11, 2]],
  ['Bhindi masala', 'vegetable', 'serving', 150, undefined, [80, 2, 5, 8, 3.2]],
  ['Palak (cooked spinach)', 'vegetable', 'serving', 150, undefined, [41, 2.9, 0.4, 6.8, 2.4]],
  ['Kachumber salad', 'vegetable', 'bowl', 120, undefined, [25, 1, 0.2, 5, 1.5]],
  ['Banana', 'fruit', 'piece', 118, undefined, [89, 1.1, 0.3, 23, 2.6]],
  ['Apple', 'fruit', 'piece', 180, undefined, [52, 0.3, 0.2, 14, 2.4]],
  ['Almonds', 'fat', 'handful', 28, undefined, [579, 21, 50, 22, 12.5]],
  ['Peanut butter', 'fat', 'tbsp', 16, undefined, [588, 25, 50, 20, 6]],
  ['Olive oil', 'fat', 'tbsp', 13.5, 2, [884, 0, 100, 0, 0]],
  ['Desi ghee', 'fat', 'tsp', 4.2, 2, [900, 0, 100, 0, 0]],
  ['Oats (dry)', 'staple', 'cup', 80, undefined, [389, 16.9, 6.9, 66, 10.6]],
  ['Dates (khajoor)', 'snack', 'piece', 7.1, undefined, [277, 1.8, 0.2, 75, 6.7]],
];

const SEEDED: readonly CandidateFood[] = SEED_ROWS.map(
  ([name, foodGroup, unit, unitGrams, maxUnits, [kcal, proteinG, fatG, carbsG, fiberG]]) => ({
    id: name,
    name,
    foodGroup,
    per100g: { kcal, proteinG, fatG, carbsG, fiberG },
    allergenTags: [],
    servingUnits: [{ name: unit, grams: unitGrams }],
    allowedSlots: [],
    ...(maxUnits === undefined ? {} : { maxUnits }),
  }),
);

const seeded = (...names: string[]): CandidateFood[] =>
  names.map((name) => {
    const found = SEEDED.find((f) => f.name === name);
    if (found === undefined) throw new Error(`fixture error: no seeded food ${name}`);
    return found;
  });

const CHICKEN = 'Chicken breast (skinless, cooked)';
const RICE = 'White rice (cooked)';
const SALAD = 'Kachumber salad';
const OIL = 'Olive oil';

const TOLERANCES = {
  kcalTolerancePct: DEFAULT_SOLVER_CONFIG.kcalTolerancePct,
  macroTolerancePct: DEFAULT_SOLVER_CONFIG.macroTolerancePct,
};
const DAY: MacroTargets = { kcal: 2200, proteinG: 176, fatG: 72, carbsG: 212, fiberG: 31 };

const targetOf = (mealIndex: number): MacroTargets => {
  const target = mealTargets(MEAL_TEMPLATES[4], DAY)[mealIndex];
  if (target === undefined) throw new Error(`fixture error: no meal ${mealIndex}`);
  return target;
};
const LUNCH = targetOf(1);

type Macros = ReturnType<typeof portionMacros>;

const sum = (macros: readonly Macros[]): Macros =>
  macros.reduce(
    (t, m) => ({
      kcal: t.kcal + m.kcal,
      proteinG: t.proteinG + m.proteinG,
      fatG: t.fatG + m.fatG,
      carbsG: t.carbsG + m.carbsG,
    }),
    { kcal: 0, proteinG: 0, fatG: 0, carbsG: 0 },
  );

const allowedGrams = (food: CandidateFood): number[] => {
  const unitGrams = food.servingUnits[0]?.grams ?? 100;
  if (food.foodGroup === 'beverage') return [unitGrams];
  const most = Math.min(8, food.maxUnits ?? Math.round(500 / unitGrams) / 2);
  return Array.from({ length: most * 2 }, (_, i) => Number((((i + 1) / 2) * unitGrams).toFixed(1)));
};

const everyPlate = (foods: readonly CandidateFood[]): Macros[] =>
  foods.reduce<Macros[]>(
    (plates, food) =>
      allowedGrams(food).flatMap((grams) =>
        plates.map((plate) => sum([plate, portionMacros(food.per100g, grams)])),
      ),
    [sum([])],
  );

const errorOf = (result: ReturnType<typeof refitMeal>): RefitError => {
  if (result.ok) throw new Error('expected a refusal');
  return result.error;
};

const gapsOf = (error: RefitError): readonly RefitGap[] => {
  if (error.code !== 'TARGET_OUT_OF_REACH' && error.code !== 'NO_AMOUNTS_IN_RANGE') {
    throw new Error(`expected gaps, got ${error.code}`);
  }
  return error.gaps;
};

describe('refitMeal', () => {
  it('fits a hand-built lunch to its share and keeps its foods in order', () => {
    const foods = seeded(CHICKEN, RICE, SALAD, OIL);
    const result = refitMeal('lunch', foods, LUNCH, TOLERANCES);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.slot).toBe('lunch');
    expect(result.value.items.map((i) => i.foodId)).toEqual(foods.map((f) => f.id));
    expect(withinBand(sum(result.value.items.map((i) => i.macros)), LUNCH, TOLERANCES)).toBe(true);
  });

  it('fits lunch with oil, misses fat without it, and names what banana and almonds miss', () => {
    const lunch = {
      kcal: 784.35,
      proteinG: 69.8360568181818,
      fatG: 26.780886363636363,
      carbsG: 65.89501704545454,
      fiberG: 10.85,
    };
    const fitted = refitMeal('lunch', seeded(CHICKEN, RICE, SALAD, OIL), lunch, TOLERANCES);
    if (!fitted.ok) throw new Error(`expected a fit, got ${fitted.error.code}`);
    expect(fitted.value.items.map((i) => [i.portionLabel, i.portionGrams])).toEqual([
      ['1.5 piece', 180],
      ['1.5 cup', 240],
      ['0.5 bowl', 60],
      ['1.5 tbsp', 20.3],
    ]);
    expect(fitted.value.totals).toEqual({ kcal: 803, proteinG: 63, fatG: 28, carbsG: 70 });

    expect(errorOf(refitMeal('lunch', seeded(CHICKEN, RICE, SALAD), lunch, TOLERANCES))).toEqual({
      code: 'TARGET_OUT_OF_REACH',
      gaps: [{ total: 'fatG', reached: 14.9, target: lunch.fatG }],
    });

    const snack = { kcal: 268.92, proteinG: 9.4122, fatG: 8.6652, carbsG: 38.3211, fiberG: 3.72 };
    expect(errorOf(refitMeal('snack', seeded('Banana', 'Almonds'), snack, TOLERANCES))).toEqual({
      code: 'NO_AMOUNTS_IN_RANGE',
      gaps: [
        { total: 'proteinG', reached: 7.2, target: snack.proteinG },
        { total: 'fatG', reached: 14.4, target: snack.fatG },
        { total: 'carbsG', reached: 33.3, target: snack.carbsG },
      ],
    });
  });

  it('says which total the foods cannot reach at the most for one meal', () => {
    const error = errorOf(refitMeal('lunch', seeded(CHICKEN, SALAD), LUNCH, TOLERANCES));
    expect(error.code).toBe('TARGET_OUT_OF_REACH');
    expect(gapsOf(error).map((g) => g.total)).toContain('carbsG');
    for (const gap of gapsOf(error)) expect(gap.reached).toBeLessThan(gap.target);
  });

  it('says which total is already over at the smallest amounts', () => {
    const small = { kcal: 100, proteinG: 0, fatG: 0, carbsG: 0, fiberG: 0 };
    expect(
      errorOf(refitMeal('snack', seeded('Banana', 'Milk (full fat)'), small, TOLERANCES)),
    ).toEqual({
      code: 'TARGET_OUT_OF_REACH',
      gaps: [{ total: 'kcal', reached: 129, target: 100 }],
    });
  });

  it('names the macro left out of range when each total is reachable only on its own', () => {
    const target = { kcal: 640, proteinG: 90, fatG: 0, carbsG: 120, fiberG: 0 };
    const error = errorOf(refitMeal('lunch', seeded(CHICKEN, RICE), target, TOLERANCES));
    expect(error.code).toBe('NO_AMOUNTS_IN_RANGE');
    expect(gapsOf(error).length).toBeGreaterThan(0);
  });

  it('names calories when the steps jump over the range', () => {
    const target = { kcal: 79, proteinG: 0, fatG: 0, carbsG: 0, fiberG: 0 };
    expect(errorOf(refitMeal('snack', seeded('Banana'), target, TOLERANCES))).toEqual({
      code: 'NO_AMOUNTS_IN_RANGE',
      gaps: [{ total: 'kcal', reached: 53, target: 79 }],
    });
  });

  it('refuses an option with no foods', () => {
    expect(errorOf(refitMeal('lunch', [], LUNCH, TOLERANCES))).toEqual({ code: 'NO_FOODS' });
  });

  it('refuses a food listed twice, by id or by name, since its most is for the whole meal', () => {
    const [rice] = seeded(RICE);
    if (rice === undefined) throw new Error('fixture error: no rice');
    const again = [rice, ...seeded(CHICKEN), rice];
    expect(errorOf(refitMeal('lunch', again, LUNCH, TOLERANCES))).toEqual({
      code: 'DUPLICATE_FOOD',
      foodId: RICE,
    });
    const otherRow = { ...rice, id: 'rice-2', name: ` ${rice.name.toUpperCase()}` };
    expect(errorOf(refitMeal('lunch', [rice, otherRow], LUNCH, TOLERANCES))).toEqual({
      code: 'DUPLICATE_FOOD',
      foodId: 'rice-2',
    });
  });

  it('says it stopped at the search limit instead of claiming there is no answer', () => {
    const foods = seeded(CHICKEN, RICE, SALAD, OIL);
    expect(
      errorOf(refitMeal('lunch', foods, LUNCH, { ...TOLERANCES, searchNodeBudget: 3 })),
    ).toEqual({ code: 'SEARCH_LIMIT' });
  });

  it.each([0, -1, Number.NaN])('throws on a calorie target of %s', (kcal) => {
    expect(() => refitMeal('lunch', seeded(RICE), { ...LUNCH, kcal }, TOLERANCES)).toThrow(
      RangeError,
    );
  });
});

const PROPERTY_RUNS = { seed: 20261223, numRuns: 400 };
const foodsOf = (maxLength: number) => fc.subarray([...SEEDED], { minLength: 1, maxLength });
const tolerances = fc.record({
  kcalTolerancePct: fc.integer({ min: 1, max: 10 }),
  macroTolerancePct: fc.integer({ min: 5, max: 20 }),
});
const anyTarget = fc
  .record({
    kcal: fc.integer({ min: 50, max: 1500 }),
    proteinPct: fc.integer({ min: 5, max: 45 }),
    fatPct: fc.integer({ min: 10, max: 45 }),
  })
  .map(({ kcal, proteinPct, fatPct }): MacroTargets => ({
    kcal,
    proteinG: (kcal * proteinPct) / 400,
    fatG: (kcal * fatPct) / 900,
    carbsG: (kcal * (100 - proteinPct - fatPct)) / 400,
    fiberG: 0,
  }));
const plateOf = (maxLength: number) =>
  foodsOf(maxLength).chain((foods) =>
    fc.tuple(...foods.map((food) => fc.constantFrom(...allowedGrams(food)))).map((grams) => ({
      foods,
      target: {
        ...sum(foods.map((food, i) => portionMacros(food.per100g, grams[i] ?? 0))),
        fiberG: 0,
      },
    })),
  );

describe('refitMeal over the seeded foods', () => {
  it('never breaks a cap, a step, the food list or the range', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.record({ foods: foodsOf(6), target: anyTarget }),
          plateOf(6).filter(({ target }) => target.kcal > 0),
        ),
        tolerances,
        ({ foods, target }, band) => {
          const result = refitMeal('lunch', foods, target, band);
          expect(refitMeal('lunch', foods, target, band)).toEqual(result);
          if (!result.ok) return;
          const { items } = result.value;
          expect(items.map((i) => i.foodId)).toEqual(foods.map((f) => f.id));
          for (const [i, food] of foods.entries()) {
            const item = items[i];
            if (item === undefined) throw new Error('unreachable: same length');
            expect(allowedGrams(food)).toContain(item.portionGrams);
            expect(item.macros).toEqual(portionMacros(food.per100g, item.portionGrams));
          }
          expect(withinBand(sum(items.map((i) => i.macros)), target, band)).toBe(true);
        },
      ),
      PROPERTY_RUNS,
    );
  });

  it('always finds amounts when amounts that hit the target exist', () => {
    fc.assert(
      fc.property(
        plateOf(6).filter(({ target }) => target.kcal > 0),
        ({ foods, target }) => {
          expect(refitMeal('lunch', foods, target, TOLERANCES).ok).toBe(true);
        },
      ),
      PROPERTY_RUNS,
    );
  });

  it('agrees with trying every amount: the closest in range, or a true refusal', () => {
    fc.assert(
      fc.property(foodsOf(3), anyTarget, tolerances, (foods, target, band) => {
        const plates = everyPlate(foods);
        const closest = Math.min(...plates.map((plate) => bandDeviation(plate, target, band)));
        const result = refitMeal('lunch', foods, target, band);
        if (result.ok) {
          const fitted = sum(result.value.items.map((i) => i.macros));
          expect(bandDeviation(fitted, target, band)).toBeCloseTo(closest, 9);
          return;
        }
        expect(plates.some((plate) => withinBand(plate, target, band))).toBe(false);
        const { code } = result.error;
        expect(['TARGET_OUT_OF_REACH', 'NO_AMOUNTS_IN_RANGE']).toContain(code);
        expect(gapsOf(result.error).length).toBeGreaterThan(0);
        if (code !== 'TARGET_OUT_OF_REACH') return;
        for (const { total, reached, target: goal } of gapsOf(result.error)) {
          const extreme =
            reached < goal
              ? Math.max(...plates.map((plate) => plate[total]))
              : Math.min(...plates.map((plate) => plate[total]));
          expect(reached).toBeCloseTo(extreme, 6);
        }
      }),
      PROPERTY_RUNS,
    );
  });
});

const MAIN_PROTEINS = [
  CHICKEN,
  'Beef qeema (lean, cooked)',
  'Daal masoor (cooked)',
  'Daal chana (cooked)',
  'Chapli kebab',
  'Tilapia fillet (cooked)',
  'Chicken karahi',
];
const MAIN_STAPLES = ['Roti (whole wheat)', RICE, 'Brown rice (cooked)'];
const VEGETABLES = ['Aloo sabzi', 'Bhindi masala', 'Palak (cooked spinach)', SALAD];
const MAIN_FATS = ['Almonds', OIL, 'Desi ghee'];
const EGGS_AND_YOGURT = [
  'Egg (whole, boiled)',
  'Egg scrambled',
  'Omelette',
  'Greek yogurt (plain)',
  'Granola yogurt bowl',
];
const BREAKFAST_STAPLES = ['Bran bread', 'Oats (dry)'];
const DRINKS = ['Black coffee', 'Green tea', 'Chai with stevia'];
const SWEET = ['Banana', 'Apple', 'Dates (khajoor)'];
const SNACK_FATS = ['Almonds', 'Peanut butter', OIL];
const SNACK_DAIRY = ['Greek yogurt (plain)', 'Granola yogurt bowl', 'Milk (full fat)'];

const slotsOf = (name: string): MealSlot[] => [
  ...([...EGGS_AND_YOGURT, ...BREAKFAST_STAPLES, ...DRINKS].includes(name)
    ? (['breakfast'] as const)
    : []),
  ...([...MAIN_PROTEINS, ...MAIN_STAPLES, ...VEGETABLES, ...MAIN_FATS].includes(name)
    ? (['lunch'] as const)
    : []),
  ...([...MAIN_PROTEINS, ...VEGETABLES].includes(name) ? (['dinner'] as const) : []),
  ...([...SWEET, ...SNACK_FATS, 'Milk (full fat)'].includes(name) ? (['snack'] as const) : []),
];

const CLIENT_DAYS: readonly MacroTargets[] = (
  [
    ['LOSE', { sex: 'M', ageYears: 30, heightCm: 178, weightKg: 84, activity: 1.55 }],
    ['MAINTAIN', { sex: 'F', ageYears: 34, heightCm: 163, weightKg: 62, activity: 1.375 }],
    ['GAIN', { sex: 'M', ageYears: 24, heightCm: 175, weightKg: 66, activity: 1.725 }],
  ] as const
).map(([preset, body]) => {
  const computed = computeTargets(body, preset, 'STANDARD');
  if (!computed.ok) throw new Error(`fixture error: ${computed.error.code}`);
  return computed.value.targets;
});

const everyOption = (parts: readonly (readonly string[])[]): CandidateFood[][] =>
  parts
    .reduce<string[][]>(
      (options, part) => options.flatMap((option) => part.map((name) => [...option, name])),
      [[]],
    )
    .map((names) => seeded(...names));

const measure = (slots: readonly MealSlot[], parts: readonly (readonly string[])[]) => {
  const counts = { options: 0, fits: 0, caloriesAloneFit: 0 };
  const options = everyOption(parts);
  for (const day of CLIENT_DAYS) {
    for (const mealCount of [3, 4, 5] as const) {
      const template = MEAL_TEMPLATES[mealCount];
      for (const [i, target] of mealTargets(template, day).entries()) {
        const slot = template[i]?.slot;
        if (slot === undefined || !slots.includes(slot)) continue;
        const caloriesAlone = { ...target, proteinG: 0, fatG: 0, carbsG: 0 };
        for (const foods of options) {
          counts.options += 1;
          if (refitMeal(slot, foods, target, TOLERANCES).ok) counts.fits += 1;
          else if (refitMeal(slot, foods, caloriesAlone, TOLERANCES).ok) {
            counts.caloriesAloneFit += 1;
          }
        }
      }
    }
  }
  return counts;
};

describe('how often hand-built options of seeded foods can fit', () => {
  it.each([
    ['protein, staple', ['lunch', 'dinner'], [MAIN_PROTEINS, MAIN_STAPLES], [378, 10, 276]],
    [
      'protein, staple, vegetable',
      ['lunch', 'dinner'],
      [MAIN_PROTEINS, MAIN_STAPLES, VEGETABLES],
      [1512, 95, 1279],
    ],
    [
      'protein, staple, vegetable, fat',
      ['lunch', 'dinner'],
      [MAIN_PROTEINS, MAIN_STAPLES, VEGETABLES, MAIN_FATS],
      [4536, 512, 3870],
    ],
    [
      'egg or yogurt, staple, drink',
      ['breakfast'],
      [EGGS_AND_YOGURT, BREAKFAST_STAPLES, DRINKS],
      [270, 16, 225],
    ],
    [
      'egg or yogurt, staple, fruit or dates, fat, drink',
      ['breakfast'],
      [EGGS_AND_YOGURT, BREAKFAST_STAPLES, SWEET, SNACK_FATS, DRINKS],
      [2430, 129, 2293],
    ],
    ['fruit or dates, fat', ['snack'], [SWEET, SNACK_FATS], [81, 0, 64]],
    ['fruit or dates, dairy', ['snack'], [SWEET, SNACK_DAIRY], [81, 6, 41]],
    ['fruit or dates, dairy, fat', ['snack'], [SWEET, SNACK_DAIRY, SNACK_FATS], [243, 2, 140]],
  ] as const)('%s', (_, slots, parts, [options, fits, caloriesAloneFit]) => {
    expect(measure(slots, parts)).toEqual({ options, fits, caloriesAloneFit });
  });

  it('returns the planner its own amounts for every meal it generates', () => {
    const planner = SEEDED.map((food) => ({ ...food, allowedSlots: slotsOf(food.name) }));
    for (const day of CLIENT_DAYS) {
      for (const mealCount of [3, 4, 5] as const) {
        const goals = mealTargets(MEAL_TEMPLATES[mealCount], day);
        const solved = solveDay(1, day, planner, { ...TOLERANCES, mealCount, seed: 'refit' });
        if (!solved.ok) throw new Error(`fixture error: ${solved.error.code}`);
        for (const { slot, mealIndex, items } of solved.value.meals) {
          const goal = goals[mealIndex];
          if (goal === undefined) throw new Error('fixture error: no goal');
          const foods = seeded(...items.map((i) => i.foodId));
          const again = refitMeal(slot, foods, goal, TOLERANCES);
          expect(again).toMatchObject({ ok: true, value: { items } });
        }
      }
    }
  });
});
