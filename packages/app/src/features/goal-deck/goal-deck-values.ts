import type { ClientDetail, PublicConfig, SaveActiveGoalInput } from '@gymos/contracts';
import type { GoalPreset, GoalRate, TargetWeightFloors } from '@gymos/core/nutrition';
import { formatWeight } from '@gymos/core/units';
import {
  ACTIVITY_LEVELS,
  activityNumber,
  type ActivityLevelValue,
} from '../../lib/activity-levels';
import { formatShortDate } from '../../lib/format/dates';
import { goalFormTargetKcal } from '../../lib/format/pace';
import { weeklyDeltaKgFromPublicConfig } from '../../lib/goal-pace';
import { lowTargetProblem } from '../../lib/low-target-weight';
import {
  readingInRange,
  vitalRange,
  type VitalSpec,
  type VitalUnits,
} from '../../lib/vital-reading';

const WEIGHT: VitalSpec = { min: 20, max: 400, kind: 'weight', unit: 'kg', whole: false };

const SAME_KG_WITHIN = 0.0075;

type FiledWeight = { text: string; kg: number } | null;

export type GoalValues = {
  activity: ActivityLevelValue | null;
  preset: GoalPreset | null;
  rate: GoalRate;
  targetKcal: number | null;
  target: string;
  start: string;
};

export type GoalStart = {
  values: GoalValues;
  filed: { start: FiledWeight; target: FiledWeight };
};

export type GoalFieldId = 'activity' | 'goal' | 'target' | 'start';
export type GoalErrors = Partial<Record<GoalFieldId, string>>;

const FIELD_ORDER = ['activity', 'goal', 'target', 'start'] as const;

const filedWeight = (kg: number | null | undefined, units: VitalUnits): FiledWeight =>
  kg == null ? null : { text: String(formatWeight(kg, units.weight).value), kg };

export const goalStart = (
  detail: ClientDetail,
  config: PublicConfig | undefined,
  units: VitalUnits,
): GoalStart => {
  const { client, goal } = detail;
  const start = filedWeight(goal?.startWeightKg ?? detail.latestWeightKg, units);
  const target = filedWeight(goal?.targetWeightKg, units);
  return {
    filed: { start, target },
    values: {
      activity:
        ACTIVITY_LEVELS.find((a) => Number(a.value) === client.activityLevel)?.value ?? null,
      preset: goal?.preset ?? null,
      rate: goal?.rate ?? 'STANDARD',
      targetKcal:
        goal === null
          ? null
          : goalFormTargetKcal(goal, {
              sex: client.sex,
              weeklyDeltaKg: weeklyDeltaKgFromPublicConfig(config, goal.preset, goal.rate),
            }),
      target: target?.text ?? '',
      start: start?.text ?? '',
    },
  };
};

export const goalWeightKg = (text: string, filed: FiledWeight, units: VitalUnits): number | null =>
  text === filed?.text ? filed.kg : readingInRange(text, WEIGHT, units);

export type GoalTry = { values: GoalValues; startKg: number | null; targetKg: number | null };

const isSameChoice = (a: GoalValues, b: GoalValues): boolean =>
  a.activity === b.activity &&
  a.preset === b.preset &&
  a.rate === b.rate &&
  a.targetKcal === b.targetKcal;

const isSameKg = (a: number | null, b: number | null): boolean =>
  a === null || b === null ? a === b : Math.abs(a - b) < SAME_KG_WITHIN;

export const goalAsTry = ({ values, filed }: GoalStart): GoalTry => ({
  values,
  startKg: filed.start?.kg ?? null,
  targetKg: filed.target?.kg ?? null,
});

export const isSameGoal = (a: GoalTry, b: GoalTry): boolean =>
  isSameChoice(a.values, b.values) &&
  isSameKg(a.startKg, b.startKg) &&
  isSameKg(a.targetKg, b.targetKg);

export const goalChanged = (now: GoalValues, then: GoalValues): boolean =>
  !isSameChoice(now, then) || now.target !== then.target || now.start !== then.start;

export const goalProblems = (
  v: GoalValues,
  { filed }: GoalStart,
  units: VitalUnits,
  floors: TargetWeightFloors | null,
): { errors: GoalErrors; first: GoalFieldId | null; alert: string } => {
  const { lo, hi } = vitalRange(WEIGHT, units);
  const between = `between ${lo} and ${hi} ${units.weight}`;
  const errors: GoalErrors = {};
  if (v.activity === null) errors.activity = 'Choose an activity level';
  if (v.preset === null) errors.goal = 'Choose a goal';
  const targetKg = goalWeightKg(v.target, filed.target, units);
  const targetProblem =
    targetKg === null
      ? `Enter a target weight ${between}`
      : lowTargetProblem(targetKg, floors, units.weight);
  if (targetProblem !== undefined) errors.target = targetProblem;
  if (goalWeightKg(v.start, filed.start, units) === null)
    errors.start = `Enter a start weight ${between}`;
  const bad = FIELD_ORDER.filter((id) => errors[id] !== undefined);
  const sentences = bad.map((id) => `${errors[id]?.replace(/\.$/, '') ?? ''}.`).join(' ');
  return {
    errors,
    first: bad[0] ?? null,
    alert: bad.length > 1 ? `${bad.length} problems. ${sentences}` : sentences,
  };
};

export const goalPayload = (
  v: GoalValues,
  { filed }: GoalStart,
  units: VitalUnits,
): SaveActiveGoalInput | null => {
  const activityLevel = activityNumber(v.activity);
  const startWeightKg = goalWeightKg(v.start, filed.start, units);
  const targetWeightKg = goalWeightKg(v.target, filed.target, units);
  if (
    activityLevel === null ||
    v.preset === null ||
    startWeightKg === null ||
    targetWeightKg === null
  )
    return null;
  return {
    activityLevel,
    preset: v.preset,
    rate: v.rate,
    startWeightKg,
    targetWeightKg,
    ...(v.targetKcal === null ? {} : { targetKcal: v.targetKcal }),
  };
};

export const startWeightSource = (
  startKg: number | null,
  goalStartKg: number | undefined,
  latest: { value: number; day: string } | undefined,
  today: string,
): string => {
  if (latest !== undefined && (startKg === null || startKg === latest.value))
    return `Latest reading, ${formatShortDate(latest.day, today)}`;
  return goalStartKg === undefined ? 'From intake' : 'From the current goal';
};
