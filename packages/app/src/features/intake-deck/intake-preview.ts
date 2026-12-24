import type { PublicConfig } from '@gymos/contracts';
import type { ActivityLevel } from '@gymos/core/nutrition';
import type { UnitPrefs } from '@gymos/core/units';
import type { ActivityLevelValue } from '../../lib/activity-levels';
import { weeklyDeltaKgFromPublicConfig } from '../../lib/goal-pace';
import { buildGoalPreview, type GoalPreview, type GoalPreviewInput } from '../../lib/goal-preview';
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

export type IntakeCalc = {
  preview: GoalPreview;
  pace: PaceControlView | null;
  aggressiveDate: string | null;
  heightCm: number;
  weightKg: number;
  targetKg: number | null;
  goalDate: string | null;
};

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
  const input: GoalPreviewInput = {
    sex: v.sex,
    dob: v.dob,
    heightCm,
    weightKg,
    activity,
    preset,
    rate: v.rate,
    startWeightKg: weightKg,
    targetWeightKg: targetKg,
    ...(config === undefined ? {} : { config }),
    today,
  };
  const preview = buildGoalPreview({ ...input, ...custom });
  if (preview === null) return null;
  const isMoving = preview.safetyIssue === null && preview.etaWeeks !== 0;
  const goalDate = isMoving ? preview.estimatedTargetDate : null;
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
  const aggressive =
    preview.belowSexFloor || preview.beyondRecommended
      ? buildGoalPreview({ ...input, rate: 'AGGRESSIVE' })
      : null;
  const aggressiveDate = aggressive?.safetyIssue === null ? aggressive.estimatedTargetDate : null;
  return { preview, pace, aggressiveDate, heightCm, weightKg, targetKg, goalDate };
};
