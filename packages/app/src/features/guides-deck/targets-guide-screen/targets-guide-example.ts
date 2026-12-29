import { GOAL_DELTA, PROTEIN_G_PER_KG, type GoalPreset } from '@gymos/core/nutrition';
import { GOAL_PRESET_OPTIONS } from '../../../lib/goal-options';
import type { GuideExampleLine } from '../guide-types';

export const TARGETS_EXAMPLE = {
  sex: 'F',
  ageYears: 32,
  heightCm: 165,
  weightKg: 78,
  activity: 1.375,
  bmrKcal: 1490,
  tdeeKcal: 2049,
  goals: {
    LOSE: { targetKcal: 1639, weeklyDeltaKg: -0.37, proteinG: 140 },
    RECOMP: { targetKcal: 1844, weeklyDeltaKg: -0.19, proteinG: 156 },
    MAINTAIN: { targetKcal: 2049, weeklyDeltaKg: 0, proteinG: 125 },
    GAIN: { targetKcal: 2254, weeklyDeltaKg: 0.19, proteinG: 140 },
  },
} as const;

const EX = TARGETS_EXAMPLE;
const number = new Intl.NumberFormat('en-US');
const kcal = (value: number) => `${number.format(value)} kcal`;

const goalName = (goal: GoalPreset) => {
  const option = GOAL_PRESET_OPTIONS.find((o) => o.value === goal);
  if (option === undefined) throw new Error(`No name for goal ${goal}`);
  return option.label;
};

const weekly = (deltaKg: number) =>
  deltaKg === 0 ? '' : `, about ${deltaKg < 0 ? '−' : '+'}${Math.abs(deltaKg)} kg a week`;

export const targetsExampleLines = (
  goal: GoalPreset,
): Record<'vitals' | 'bmr' | 'tdee' | 'goal' | 'macros', GuideExampleLine> => {
  const { targetKcal, weeklyDeltaKg, proteinG } = EX.goals[goal];
  const name = goalName(goal);
  return {
    vitals: {
      before: `Woman, ${EX.ageYears} years, ${EX.heightCm} cm, ${EX.weightKg} kg, light activity.`,
      result: '',
      after: '',
    },
    bmr: {
      before: `10 × ${EX.weightKg} + 6.25 × ${EX.heightCm} − 5 × ${EX.ageYears} − 161 = `,
      result: kcal(EX.bmrKcal),
      after: '',
    },
    tdee: {
      before: `${number.format(EX.bmrKcal)} × ${EX.activity} = `,
      result: kcal(EX.tdeeKcal),
      after: '',
    },
    goal: {
      before: `${name}, Standard: ${number.format(EX.tdeeKcal)} × ${(1 + GOAL_DELTA[goal].STANDARD).toFixed(2)} = `,
      result: `${kcal(targetKcal)} a day`,
      after: weekly(weeklyDeltaKg),
    },
    macros: {
      before: `${name}: ${EX.weightKg} kg × ${PROTEIN_G_PER_KG[goal]} g = `,
      result: `${proteinG} g protein`,
      after: '',
    },
  };
};

export const targetsExampleFigures = (goal: GoalPreset): Record<string, string> => ({
  vitals: `${EX.weightKg} kg`,
  bmr: kcal(EX.bmrKcal),
  tdee: kcal(EX.tdeeKcal),
  goal: kcal(EX.goals[goal].targetKcal),
  macros: `${EX.goals[goal].proteinG} g protein`,
});

export const targetsExampleKcal = (goal: GoalPreset) => number.format(EX.goals[goal].targetKcal);

export const TARGETS_EXAMPLE_LABEL = `Example: woman, ${EX.ageYears}, ${EX.heightCm} cm, ${EX.weightKg} kg`;
