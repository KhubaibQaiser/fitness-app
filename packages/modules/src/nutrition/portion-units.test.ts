import { describe, expect, it } from 'vitest';
import { FOOD_SEED } from '@gymos/db';
import { amountIn, MAX_PORTION_GRAMS, portionForKcal, portionUnitOf } from './portion-units';

describe('portionUnitOf', () => {
  it.each([
    ['cup', 0.25],
    ['tbsp', 0.5],
    ['tsp', 0.5],
    ['slice', 0.5],
    ['bowl', 0.5],
    ['glass', 0.5],
    ['piece', 1],
    ['roti', 1],
    ['serving', 1],
  ])('steps a %s by %s', (name, step) => {
    expect(portionUnitOf({ name, grams: 100 }, null).step).toBe(step);
  });

  it('counts the largest amount in the food unit and in grams', () => {
    expect(portionUnitOf({ name: 'tsp', grams: 4.2 }, 2)).toEqual({
      name: 'tsp',
      grams: 4.2,
      step: 0.5,
      max: 2,
      maxGrams: 8.4,
    });
  });

  it('gives no largest amount when the catalog holds none', () => {
    expect(portionUnitOf({ name: 'cup', grams: 200 }, null)).toMatchObject({
      max: null,
      maxGrams: null,
    });
  });

  it('counts a food without a serving unit in grams, 10 at a time', () => {
    expect(portionUnitOf(undefined, null)).toEqual({
      name: 'g',
      grams: 1,
      step: 10,
      max: null,
      maxGrams: null,
    });
    expect(portionUnitOf(undefined, 2.5)).toMatchObject({ max: 250, maxGrams: 250 });
  });
});

describe('portionForKcal', () => {
  const foodNamed = (name: string) => {
    const food = FOOD_SEED.find((f) => f.name === name);
    if (food === undefined) throw new Error(`no food ${name}`);
    return {
      kcal: food.per100g.kcal,
      unit: portionUnitOf(food.servingUnits[0], food.maxUnits ?? null),
    };
  };
  const kcalOf = (name: string, grams: number) => (foodNamed(name).kcal * grams) / 100;

  it.each([
    ['Chicken breast (skinless, cooked)', 120, 'Olive oil', 1.5],
    ['Milk (full fat)', 120, 'Desi ghee', 2],
    ['Chicken breast (skinless, cooked)', 120, 'Egg (whole, boiled)', 3],
    ['White rice (cooked)', 200, 'Roti (whole wheat)', 2],
    ['Olive oil', 27, 'White rice (cooked)', 1.25],
    ['Almonds', 56, 'Egg (whole, boiled)', 3],
    ['Desi ghee', 2.1, 'Chicken breast (skinless, cooked)', 1],
    ['Chicken breast (skinless, cooked)', 120, 'Black coffee', 0.25],
    ['Black coffee', 240, 'Banana', 1],
  ])('turns %s, %s g, into %s: %s', (from, grams, to, amount) => {
    const { kcal, unit } = foodNamed(to);
    const portion = portionForKcal(unit, kcal, kcalOf(from, grams));
    expect(amountIn(unit, portion)).toBe(amount);
  });

  it('counts a food without a serving unit in tens of grams', () => {
    expect(portionForKcal(portionUnitOf(undefined, null), 20, 198)).toBe(990);
    expect(portionForKcal(portionUnitOf(undefined, null), 150, 198)).toBe(130);
    expect(portionForKcal(portionUnitOf(undefined, 1), 150, 198)).toBe(100);
  });

  it('stays on whole steps within the largest portion a plan takes', () => {
    expect(portionForKcal(portionUnitOf(undefined, null), 15, 900)).toBe(MAX_PORTION_GRAMS);
    expect(portionForKcal(portionUnitOf({ name: 'cup', grams: 235 }, null), 15, 900)).toBe(2996.3);
  });

  it('gives the largest portion a plan takes when one step is heavier', () => {
    const pot = portionUnitOf({ name: 'pot', grams: 3500 }, null);
    expect(portionForKcal(pot, 60, 500)).toBe(MAX_PORTION_GRAMS);
    expect(portionForKcal(pot, 2, 500)).toBe(MAX_PORTION_GRAMS);
  });
});

describe('amountIn', () => {
  it('gives the portion in the unit, to two places', () => {
    const cup = portionUnitOf({ name: 'cup', grams: 160 }, 3);
    expect(amountIn(cup, 240)).toBe(1.5);
    expect(amountIn(cup, 250)).toBe(1.56);
    expect(amountIn(portionUnitOf(undefined, null), 85.5)).toBe(85.5);
  });

  it('returns to the same amount after a step is saved in grams to one place', () => {
    for (const [name, grams] of [
      ['tsp', 4.2],
      ['tbsp', 13.5],
      ['cup', 245],
      ['slice', 35],
    ] as const) {
      const unit = portionUnitOf({ name, grams }, null);
      for (let steps = 1; steps <= 20; steps += 1) {
        const amount = steps * unit.step;
        expect(amountIn(unit, Number((amount * grams).toFixed(1)))).toBe(amount);
      }
    }
  });

  it.each([
    [3.5, 0.5],
    [10.6, 1.5],
    [17.8, 2.5],
    [24.8, 3.5],
  ])('shows %s g of a 7.1 g piece as %s', (grams, amount) => {
    expect(amountIn(portionUnitOf({ name: 'piece', grams: 7.1 }, null), grams)).toBe(amount);
  });

  it('leaves a portion typed in grams as it is', () => {
    expect(amountIn(portionUnitOf(undefined, null), 85.3)).toBe(85.3);
    expect(amountIn(portionUnitOf({ name: 'piece', grams: 7.1 }, null), 3.6)).toBe(0.51);
  });

  it.each(FOOD_SEED.flatMap((f) => f.servingUnits.map((unit) => [f.name, unit] as const)))(
    'reads every half and every step of %s back, and returns to the same grams',
    (_name, serving) => {
      const unit = portionUnitOf(serving, null);
      const inGrams = (amount: number) => Number((amount * unit.grams).toFixed(1));
      for (const step of [0.5, unit.step]) {
        for (let amount = step; amount <= 20; amount += step) {
          const shown = amountIn(unit, inGrams(amount));
          expect(shown).toBe(amount);
          expect(inGrams(shown)).toBe(inGrams(amount));
        }
      }
    },
  );
});
