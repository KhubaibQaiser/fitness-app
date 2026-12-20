import type { PublicConfig } from '@gymos/contracts';
import type { ActivityLevel } from '@gymos/core/nutrition';
import type { UnitPrefs } from '@gymos/core/units';
import type { ActivityLevelValue } from '../../lib/activity-levels';
import { weeklyDeltaKgFromPublicConfig } from '../../lib/goal-pace';
import { buildGoalPreview, type GoalPreview } from '../../lib/goal-preview';
import { buildPaceControlView, type PaceControlView } from '../../lib/pace-control';
import { intakeHeightCm, intakeTargetKg, intakeWeightKg } from './intake-numbers';
import type { IntakeValues } from './intake-values';

export const ACTIVITY_FACTOR: Record<ActivityLevelValue, ActivityLevel> = {
  '1.2': 1.2,
  '1.375': 1.375,
  '1.55': 1.55,
  '1.725': 1.725,
  '1.9': 1.9,
};

/** What the working and the Goal part are drawn from: every figure is `packages/core`'s (rule 2). */
export type IntakeCalc = {
  preview: GoalPreview;
  /** The shipped pace control for the chosen goal; null before a goal. */
  pace: PaceControlView | null;
  heightCm: number;
  weightKg: number;
  targetKg: number | null;
};

/**
 * Runs the shipped preview on what the coach has entered, or answers null while sex, date of birth, height,
 * weight or activity is missing or out of bounds: no age is ever assumed (rule 4, O432). Before a goal it runs at
 * Maintain, which gives the body's own figures (TDEE) and nothing the screen shows as a target.
 */
export const buildIntakeCalc = (
  v: IntakeValues,
  prefs: UnitPrefs,
  config: PublicConfig | undefined,
  today: Date,
): IntakeCalc | null => {
  const heightCm = intakeHeightCm(v);
  const weightKg = intakeWeightKg(v, prefs);
  if (v.sex === null || v.dob.trim() === '' || v.activity === null) return null;
  if (heightCm === null || heightCm < 100 || heightCm > 305) return null;
  if (weightKg === null || weightKg < 20 || weightKg > 400) return null;
  const activity = ACTIVITY_FACTOR[v.activity];
  const preset = v.goal ?? 'MAINTAIN';
  const targetKg = intakeTargetKg(v, prefs);
  const custom = v.goal !== null && v.targetKcal !== null ? { targetKcal: v.targetKcal } : {};
  const preview = buildGoalPreview({
    sex: v.sex,
    dob: v.dob,
    heightCm,
    weightKg,
    activity,
    preset,
    rate: v.rate,
    startWeightKg: weightKg,
    targetWeightKg: targetKg,
    ...custom,
    ...(config === undefined ? {} : { config }),
    today,
  });
  // No real age (a date in the last year, today or later): the empty working, never an assumed age (#595).
  if (preview === null) return null;
  const pace =
    v.goal === null
      ? null
      : buildPaceControlView({
          sex: v.sex,
          ageYears: preview.ageYears,
          heightCm,
          weightKg,
          activity,
          preset,
          rate: v.rate,
          ...custom,
          weeklyDeltaForRate: (rate) => weeklyDeltaKgFromPublicConfig(config, preset, rate),
        });
  return { preview, pace, heightCm, weightKg, targetKg };
};
