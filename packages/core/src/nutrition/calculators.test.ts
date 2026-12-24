import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { feetInchesToCm, lbToKg } from '../units/convert';
import {
  bmiCategory,
  bmiOf,
  calorieChange,
  MACRO_PRESETS,
  macroEnergyShares,
  macroPreset,
  macroSplit,
  targetWeightFloors,
} from './calculators';

describe('bmiOf', () => {
  it('is kg over metres squared', () => {
    expect(bmiOf(75, 175)).toBeCloseTo(24.489_796, 6);
  });

  it('reads the imperial path through the unit conversions', () => {
    // 165 lb at 5 ft 9 in.
    expect(bmiOf(lbToKg(165), feetInchesToCm({ feet: 5, inches: 9 }))).toBeCloseTo(24.366, 3);
  });

  it('is null without both values or with no height', () => {
    expect(bmiOf(null, 175)).toBeNull();
    expect(bmiOf(75, null)).toBeNull();
    expect(bmiOf(75, 0)).toBeNull();
  });

  it('is null when the result is not finite', () => {
    expect(bmiOf(Number.POSITIVE_INFINITY, 175)).toBeNull();
    expect(bmiOf(75, Number.NaN)).toBeNull();
  });
});

describe('bmiCategory: the WHO adult cuts at 18.5, 25 and 30', () => {
  it.each([
    [18.49, 'Underweight'],
    [18.5, 'Normal'],
    [24.99, 'Normal'],
    [25, 'Overweight'],
    [29.99, 'Overweight'],
    [30, 'Obese'],
  ] as const)('%s is %s', (bmi, category) => {
    expect(bmiCategory(bmi)).toBe(category);
  });
});

describe('targetWeightFloors: BMI 16 and 18.5 for the height, from age 19', () => {
  const TODAY = '2026-12-24';
  const BORN = '1994-03-12';

  it.each([
    [165, 43.56, 50.37],
    [200, 64, 74],
    [167, 44.63, 51.6],
  ])('at %s cm refuses under %s kg and warns under %s kg', (heightCm, refusedUnder, lowUnder) => {
    expect(targetWeightFloors(heightCm, BORN, TODAY)).toEqual({
      refusedUnderKg: refusedUnder,
      underweightUnderKg: lowUnder,
    });
  });

  it('is never under the BMI it stands for, and at most 0.01 kg over it', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1000, max: 3050 }), (tenths) => {
        const heightCm = tenths / 10;
        const floors = targetWeightFloors(heightCm, BORN, TODAY);
        for (const [kg, bmi] of [
          [floors?.refusedUnderKg ?? 0, 16],
          [floors?.underweightUnderKg ?? 0, 18.5],
        ] as const) {
          expect(bmiOf(kg, heightCm)).toBeGreaterThan(bmi - 1e-9);
          expect(bmiOf(kg - 0.01, heightCm)).toBeLessThan(bmi);
        }
      }),
    );
  });

  it('takes a height as it is stored, to 0.1 cm', () => {
    expect(targetWeightFloors(165.1 + 0.04, BORN, TODAY)).toEqual(
      targetWeightFloors(165.1, BORN, TODAY),
    );
  });

  it.each([
    ['the day before turning 19', '2007-12-25', false],
    ['the 19th birthday', '2007-12-24', true],
  ])('starts at 19: %s', (_label, dob, applies) => {
    expect(targetWeightFloors(165, dob, TODAY) !== null).toBe(applies);
  });

  it('starts on 1 March for someone born on 29 February', () => {
    expect(targetWeightFloors(165, '2004-02-29', '2023-02-28')).toBeNull();
    expect(targetWeightFloors(165, '2004-02-29', '2023-03-01')).not.toBeNull();
  });

  it('has no floor without a height', () => {
    expect(targetWeightFloors(null, BORN, TODAY)).toBeNull();
  });

  it.each([null, '', 'soon', '2010-02-30', '2010-13-01'])(
    'takes a client whose date of birth is %j for an adult (O636)',
    (dob) => {
      expect(targetWeightFloors(165, dob, TODAY)).toEqual(targetWeightFloors(165, BORN, TODAY));
    },
  );
});

describe('macro presets', () => {
  it('each preset adds to 100%', () => {
    for (const p of MACRO_PRESETS) expect(p.proteinPct + p.fatPct + p.carbPct).toBe(100);
  });

  it('finds a preset by id and refuses an unknown one', () => {
    expect(macroPreset('low-carb').label).toBe('Low carb');
    expect(() => macroPreset('keto')).toThrow('Unknown macro preset: keto');
  });
});

describe('macroSplit: grams rounded as shipped, kcal from the rounded grams', () => {
  it.each([
    ['balanced', { protein: [165, 660], fat: [73, 657], carbs: [220, 880] }],
    ['high-protein', { protein: [220, 880], fat: [73, 657], carbs: [165, 660] }],
    ['low-carb', { protein: [220, 880], fat: [98, 882], carbs: [110, 440] }],
  ] as const)('%s at 2200 kcal', (id, want) => {
    const s = macroSplit(2200, macroPreset(id));
    expect(s.protein).toEqual({ grams: want.protein[0], kcal: want.protein[1] });
    expect(s.fat).toEqual({ grams: want.fat[0], kcal: want.fat[1] });
    expect(s.carbs).toEqual({ grams: want.carbs[0], kcal: want.carbs[1] });
  });

  it('shows 603 kcal for 67 g of fat, not the share of the day', () => {
    // 2000 × 30% / 9 = 66.7, rounded to 67 g; 67 × 9 = 603.
    expect(macroSplit(2000, macroPreset('balanced')).fat).toEqual({ grams: 67, kcal: 603 });
  });
});

describe('calorieChange: the target less the shown TDEE', () => {
  it('is the difference and its share of TDEE, rounded', () => {
    expect(calorieChange(2633.4, 2106)).toEqual({ kcal: -527, pct: -20 });
    expect(calorieChange(2500, 2800)).toEqual({ kcal: 300, pct: 12 });
    expect(calorieChange(2500, 2500)).toEqual({ kcal: 0, pct: 0 });
  });

  it('works from the rounded TDEE so it agrees with the TDEE shown beside it', () => {
    // TDEE 2499.6 shows as 2500; target 2000 is 500 under what the coach reads.
    expect(calorieChange(2499.6, 2000).kcal).toBe(-500);
  });

  it('has no percent for a TDEE of 0 or less, or one that is not finite', () => {
    expect(calorieChange(0, 1200)).toEqual({ kcal: 1200, pct: null });
    expect(calorieChange(-10, 1200).pct).toBeNull();
    expect(calorieChange(Number.POSITIVE_INFINITY, 1200).pct).toBeNull();
  });
});

describe("macroEnergyShares: the macros' own energy, whole percents that add to 100", () => {
  const sum = (s: ReturnType<typeof macroEnergyShares>) => s.protein.pct + s.carbs.pct + s.fat.pct;
  it('gives exact kcal from KCAL_PER_G', () => {
    const s = macroEnergyShares({ proteinG: 150, carbsG: 210, fatG: 70 });
    expect([s.protein.kcal, s.carbs.kcal, s.fat.kcal]).toEqual([600, 840, 630]);
    expect([s.protein.pct, s.carbs.pct, s.fat.pct]).toEqual([29, 41, 30]);
  });
  it('adds to 100 where plain rounding gives 99', () => {
    const s = macroEnergyShares({ proteinG: 1, carbsG: 2, fatG: 19 });
    expect(sum(s)).toBe(100);
    expect([s.protein.pct, s.carbs.pct, s.fat.pct]).toEqual([2, 4, 94]);
  });
  it('adds to 100 where plain rounding gives 101', () => {
    const s = macroEnergyShares({ proteinG: 1, carbsG: 1, fatG: 1 });
    expect(sum(s)).toBe(100);
    expect([s.protein.pct, s.carbs.pct, s.fat.pct]).toEqual([24, 23, 53]);
  });
  it('is all zero, never NaN, when every gram is 0', () => {
    const s = macroEnergyShares({ proteinG: 0, carbsG: 0, fatG: 0 });
    expect(s).toEqual({
      protein: { kcal: 0, pct: 0 },
      carbs: { kcal: 0, pct: 0 },
      fat: { kcal: 0, pct: 0 },
    });
  });
});
