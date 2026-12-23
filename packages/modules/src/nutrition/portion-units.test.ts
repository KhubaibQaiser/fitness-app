import { describe, expect, it } from 'vitest';
import { amountIn, portionUnitOf } from './portion-units';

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
});
