import { describe, expect, it } from 'vitest';
import { bmr, computeTargets, GOAL_PRESETS, tdee } from '@gymos/core/nutrition';
import { TARGETS_EXAMPLE as EX, targetsExampleLines } from './targets-guide-example';

const body = {
  sex: EX.sex,
  ageYears: EX.ageYears,
  heightCm: EX.heightCm,
  weightKg: EX.weightKg,
  activity: EX.activity,
};

const words = (line: { before: string; result: string; after: string }) =>
  `${line.before}${line.result}${line.after}`;

describe('the example client’s figures are the engine’s', () => {
  it('resting burn and daily burn', () => {
    expect(EX.bmrKcal).toBe(Math.round(bmr(body)));
    expect(EX.tdeeKcal).toBe(Math.round(tdee(body)));
  });

  it.each(GOAL_PRESETS)('target, weekly change and protein for %s at the Standard pace', (goal) => {
    const result = computeTargets(body, goal, 'STANDARD');
    if (!result.ok) throw new Error(result.error.code);
    expect(EX.goals[goal]).toEqual({
      targetKcal: result.value.targets.kcal,
      weeklyDeltaKg: result.value.expectedWeeklyDeltaKg + 0,
      proteinG: result.value.targets.proteinG,
    });
  });
});

describe('the example’s lines', () => {
  it('works through each step for the goal chosen', () => {
    const lines = targetsExampleLines('LOSE');
    expect(words(lines.vitals)).toBe('Woman, 32 years, 165 cm, 78 kg, light activity.');
    expect(words(lines.bmr)).toBe('10 × 78 + 6.25 × 165 − 5 × 32 − 161 = 1,490 kcal');
    expect(words(lines.tdee)).toBe('1,490 × 1.375 = 2,049 kcal');
    expect(words(lines.goal)).toBe(
      'Lose fat, Standard: 2,049 × 0.80 = 1,639 kcal a day, about −0.37 kg a week',
    );
    expect(words(lines.macros)).toBe('Lose fat: 78 kg × 2.2 g = 172 g protein');
  });

  it('leaves the weekly change out for Maintain, and signs a gain', () => {
    expect(words(targetsExampleLines('MAINTAIN').goal)).toBe(
      'Maintain, Standard: 2,049 × 1.00 = 2,049 kcal a day',
    );
    expect(words(targetsExampleLines('GAIN').goal)).toBe(
      'Gain, Standard: 2,049 × 1.10 = 2,254 kcal a day, about +0.19 kg a week',
    );
    expect(words(targetsExampleLines('RECOMP').macros)).toBe('Recomp: 78 kg × 2 g = 156 g protein');
  });
});
