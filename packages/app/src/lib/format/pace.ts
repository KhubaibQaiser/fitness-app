import type { Goal } from '@gymos/contracts';
import { recommendedKcalForPace, type GoalRate, type Sex } from '@gymos/core/nutrition';
import { formatWeight, type WeightUnit } from '@gymos/core/units';

/**
 * The one label source for a goal's pace (Gentle · Standard · Aggressive · Custom) and its weekly change.
 * The goal form, the Plan tab, intake and Tools read it (`pace-control.ts` builds the slider on it).
 * The owner chose "Aggressive" throughout (2026-11-30), where the F2 spec says "Faster".
 */

export const PACE_WORDS: Record<GoalRate, string> = {
  CONSERVATIVE: 'Gentle',
  STANDARD: 'Standard',
  AGGRESSIVE: 'Aggressive',
};
export const CUSTOM_PACE = 'Custom';

const isGoalRate = (rate: string): rate is GoalRate => Object.hasOwn(PACE_WORDS, rate);

export const paceWord = (rate: string): string => {
  if (!isGoalRate(rate)) throw new Error(`Unknown goal rate: ${rate}`);
  return PACE_WORDS[rate];
};

/** The named pace, or "Custom" when the coach set the calories by hand. */
export const paceLabel = (rate: string, custom: boolean): string =>
  custom ? CUSTOM_PACE : paceWord(rate);

const MINUS = '−';
const NBSP = ' ';
const twoDecimals = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 2 });

/** "−0.51 kg/wk", "+0.25 lb/wk", "0 kg/wk", in the coach's weight unit. */
export const formatWeeklyChange = (kgPerWeek: number, unit: WeightUnit): string => {
  if (!Number.isFinite(kgPerWeek)) throw new Error(`Weekly change is not a number: ${kgPerWeek}`);
  const shown = formatWeight(kgPerWeek, unit, 2);
  if (shown.value === 0) return `0${NBSP}${shown.unit}/wk`;
  const sign = shown.value < 0 ? MINUS : '+';
  return `${sign}${twoDecimals.format(Math.abs(shown.value))}${NBSP}${shown.unit}/wk`;
};

type SavedGoal = Pick<
  Goal,
  'preset' | 'rate' | 'startWeightKg' | 'targetKcal' | 'tdeeEstimate' | 'expectedWeeklyDeltaKg'
>;
type SavedGoalContext = {
  sex: Sex;
  /** The tenant's kg/week for this preset and rate, when it sets one. */
  weeklyDeltaKg?: number | undefined;
};

/**
 * Whether a saved goal's calories are the coach's own. The server stores the resolved calories on every
 * goal, so they are judged against the TDEE saved with the goal. Bug 9's cause: the goal form judged them
 * against a TDEE recomputed today, so a birthday (age comes from today's date) or a changed input moved
 * the recommendation by more than 1 kcal and a named pace read "Custom pace".
 */
export const isCustomGoalKcal = (goal: SavedGoal, context: SavedGoalContext): boolean => {
  if (goal.targetKcal === null || goal.tdeeEstimate === null) return false;
  const recommended = recommendedKcalForPace(goal.tdeeEstimate, goal.preset, goal.rate, {
    sex: context.sex,
    weightKg: goal.startWeightKg,
    ...(context.weeklyDeltaKg !== undefined ? { weeklyDeltaKg: context.weeklyDeltaKg } : {}),
  });
  return Math.abs(goal.targetKcal - recommended) > 1;
};

/** A saved goal's pace for the Plan tab and the hub: "Standard · −0.51 kg/wk". */
export const savedGoalPace = (
  goal: SavedGoal,
  context: SavedGoalContext & { unit: WeightUnit },
): { label: string; weekly: string; text: string } => {
  const label = paceLabel(goal.rate, isCustomGoalKcal(goal, context));
  const weekly = formatWeeklyChange(goal.expectedWeeklyDeltaKg, context.unit);
  return { label, weekly, text: `${label} · ${weekly}` };
};

/**
 * The calories the goal form starts from: the coach's own for a custom goal, none for a named pace, so the
 * form recomputes the named pace from today's inputs and shows the same label as the Plan tab.
 */
export const goalFormTargetKcal = (goal: SavedGoal, context: SavedGoalContext): number | null =>
  isCustomGoalKcal(goal, context) ? goal.targetKcal : null;
