import type { ClientDetail, PublicConfig } from '@gymos/contracts';
import { activityNumber } from '../../lib/activity-levels';
import { weeklyDeltaKgFromPublicConfig } from '../../lib/goal-pace';
import { ageYearsFromDob, buildGoalPreview, type GoalPreview } from '../../lib/goal-preview';
import { buildPaceControlView, type PaceControlView } from '../../lib/pace-control';
import type { GoalValues } from './goal-deck-values';

export type GoalFigures = {
  pace: PaceControlView | null;
  preview: GoalPreview | null;
  hint: string;
};

export const goalFigures = (
  client: ClientDetail['client'] | undefined,
  v: GoalValues,
  startKg: number | null,
  targetKg: number | null,
  config: PublicConfig | undefined,
): GoalFigures => {
  const waiting = (hint: string): GoalFigures => ({ pace: null, preview: null, hint });
  const ageYears = ageYearsFromDob(client?.dob);
  if (client !== undefined && ageYears === null) return waiting('Needs a date of birth.');
  const activity = activityNumber(v.activity);
  if (client?.heightCm == null || ageYears === null || startKg === null || activity === null)
    return waiting('Enter height, weight and activity to set a calorie target.');
  const { preset, rate, targetKcal } = v;
  if (preset === null) return waiting('Choose a goal to set its pace.');
  const body = {
    sex: client.sex,
    heightCm: client.heightCm,
    weightKg: startKg,
    activity,
    preset,
    rate,
    ...(targetKcal === null ? {} : { targetKcal }),
  };
  const pace = buildPaceControlView({
    ...body,
    ageYears,
    weeklyDeltaForRate: (r) => weeklyDeltaKgFromPublicConfig(config, preset, r),
  });
  return {
    pace: preset === 'MAINTAIN' && !pace.kcalOverridden ? { ...pace, label: 'Maintain' } : pace,
    preview: buildGoalPreview({
      ...body,
      dob: client.dob,
      startWeightKg: startKg,
      targetWeightKg: targetKg,
      ...(config === undefined ? {} : { config }),
    }),
    hint: '',
  };
};
