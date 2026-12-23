import {
  calorieFloor,
  nearestGoalRate,
  paceSliderBounds,
  recommendedKcalForPace,
  resolvePaceEnergy,
  tdee,
  type ActivityLevel,
  type GoalPreset,
  type GoalRate,
  type Sex,
} from '@gymos/core/nutrition';
import type { PaceSliderTone, PaceSliderWarning } from '@gymos/ui';
import { PACE_WORDS, paceLabel } from './format/pace';
import { formatPaceKgPerWeek } from './goal-pace';

const RATES = ['CONSERVATIVE', 'STANDARD', 'AGGRESSIVE'] as const satisfies readonly GoalRate[];
const kcalNumber = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 });

export type PaceControlInput = {
  sex: Sex;
  ageYears: number;
  heightCm: number;
  weightKg: number;
  activity: ActivityLevel;
  preset: GoalPreset;
  rate: GoalRate;
  targetKcal?: number;
  weeklyDeltaForRate?: (rate: GoalRate) => number | undefined;
};

export type PaceControlView = {
  min: number;
  max: number;
  value: number;
  ticks: { value: number; label: string; rate: GoalRate }[];
  suggestedValue: number;
  /** The pace label every entry point shows (`format/pace.ts`): Gentle, Standard, Aggressive or Custom. */
  label: string;
  tone: PaceSliderTone;
  hint: string;
  helper: string;
  warning: PaceSliderWarning;
  nearestRate: GoalRate;
  recommendedKcal: number;
  sexFloorKcal: number;
  kcalOverridden: boolean;
  beyondRecommended: boolean;
  belowSexFloor: boolean;
  expectedWeeklyDeltaKg: number;
};

/** The helper for a target the coach set by hand (shared 9.42): one source for the Goal part's words. */
export const customTargetHelper = (suggestedKcal: number): string =>
  `Custom target · suggested is ${kcalNumber.format(suggestedKcal)} kcal.`;

export const buildPaceControlView = (input: PaceControlInput): PaceControlView => {
  const physiology = {
    sex: input.sex,
    ageYears: input.ageYears,
    heightCm: input.heightCm,
    weightKg: input.weightKg,
    activity: input.activity,
  };
  const tdeeKcal = tdee(physiology);
  const weeklyFor = (rate: GoalRate): number | undefined => input.weeklyDeltaForRate?.(rate);
  const energyInputFor = (rate: GoalRate) => {
    const weeklyDeltaKg = weeklyFor(rate);
    return {
      sex: input.sex,
      weightKg: input.weightKg,
      ...(weeklyDeltaKg !== undefined ? { weeklyDeltaKg } : {}),
    };
  };
  const bounds = paceSliderBounds(tdeeKcal, input.preset);
  const ticks = RATES.map((rate) => ({
    value: recommendedKcalForPace(tdeeKcal, input.preset, rate, energyInputFor(rate)),
    label: PACE_WORDS[rate],
    rate,
  }));
  const suggestedValue = recommendedKcalForPace(
    tdeeKcal,
    input.preset,
    'STANDARD',
    energyInputFor('STANDARD'),
  );
  const currentWeekly = weeklyFor(input.rate);
  const energy = resolvePaceEnergy(tdeeKcal, input.preset, input.rate, {
    sex: input.sex,
    weightKg: input.weightKg,
    ...(currentWeekly !== undefined ? { weeklyDeltaKg: currentWeekly } : {}),
    ...(input.targetKcal !== undefined ? { targetKcal: input.targetKcal } : {}),
  });
  const value = Math.min(bounds.max, Math.max(bounds.min, energy.targetKcal));
  const nearestRate = nearestGoalRate(tdeeKcal, input.preset, value, energyInputFor(input.rate));
  const recommendedKcal = recommendedKcalForPace(
    tdeeKcal,
    input.preset,
    nearestRate,
    energyInputFor(nearestRate),
  );
  const sexFloorKcal = calorieFloor(input.sex);

  let warning: PaceSliderWarning = 'none';
  if (energy.belowSexFloor) warning = 'floor';
  else if (energy.beyondRecommended) warning = 'beyond';
  else if (energy.kcalOverridden) warning = 'custom';

  let helper = 'Suggested for this goal.';
  if (warning === 'custom') {
    helper = customTargetHelper(suggestedValue);
  } else if (warning === 'beyond') {
    helper = `Beyond the recommended ${PACE_WORDS.AGGRESSIVE} pace. This may not be healthy for every client. Review at check-in.`;
  } else if (warning === 'floor') {
    helper = `Below the ${kcalNumber.format(sexFloorKcal)} kcal minimum for this client. This may not be healthy. Review at check-in.`;
  }

  return {
    min: bounds.min,
    max: bounds.max,
    value,
    ticks,
    suggestedValue,
    label: paceLabel(nearestRate, energy.kcalOverridden),
    tone: bounds.tone,
    hint: formatPaceKgPerWeek(energy.expectedWeeklyDeltaKg),
    helper,
    warning,
    nearestRate,
    recommendedKcal,
    sexFloorKcal,
    kcalOverridden: energy.kcalOverridden,
    beyondRecommended: energy.beyondRecommended,
    belowSexFloor: energy.belowSexFloor,
    expectedWeeklyDeltaKg: energy.expectedWeeklyDeltaKg,
  };
};

/** Map a slider kcal onto the nearest named pace (Standard when all ticks coincide). */
export const rateFromSliderKcal = (
  kcal: number,
  ticks: readonly PaceControlView['ticks'][number][],
): GoalRate => {
  const unique = new Set(ticks.map((tick) => tick.value));
  if (unique.size <= 1) return 'STANDARD';
  const first = ticks[0];
  if (first === undefined) return 'STANDARD';
  return ticks.reduce((best, tick) =>
    Math.abs(tick.value - kcal) < Math.abs(best.value - kcal) ? tick : best,
  ).rate;
};
