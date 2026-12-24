import { calorieFloor } from '@gymos/core/nutrition';
import { formatWeight, type UnitPrefs } from '@gymos/core/units';
import { ACTIVITY_LEVELS } from '../../lib/activity-levels';
import { calendarDateOf, formatDateWithYear, NBSP } from '../../lib/format/dates';
import { formatWeeklyChange } from '../../lib/format/pace';
import { formatBodyWeight, formatHeight } from '../../lib/format/units';
import { GOAL_PRESET_OPTIONS } from '../../lib/goal-options';
import { ageYearsFromDob, formatGoalEta } from '../../lib/goal-preview';
import { intakeBody, intakeTargetKg } from './intake-numbers';
import type { IntakeCalc } from './intake-preview';
import type { IntakeStep, IntakeValues } from './intake-values';

export type WorkingLine = {
  step: IntakeStep;
  name: string;
  small: string;
  figure: string | null;
  total: boolean;
  current: boolean;
  low: boolean;
};

export type WorkingView = {
  headline: { label: string | null; figure: string | null; line: string };
  lines: readonly WorkingLine[];
};

const kcal = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 });
const oneDecimal = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 1 });
const MINUS = '−';
const NOT_COMPUTED = 'Not computed';
export const NOT_TOWARD_TARGET = 'This pace does not move toward the target weight.';
const UNDER_ONE = 'No figure under 1 year of age';
const ACTIVITY_NEEDS = 'Needs an activity level';

const isUnderOne = (v: IntakeValues, today: Date | null): boolean =>
  today !== null && calendarDateOf(v.dob.trim()) !== null && ageYearsFromDob(v.dob, today) === null;

const missingBody = (v: IntakeValues, prefs: UnitPrefs): string[] => {
  const { heightCm, weightKg } = intakeBody(v, prefs);
  return [
    v.sex === null ? 'sex' : '',
    calendarDateOf(v.dob.trim()) === null ? 'date of birth' : '',
    heightCm === null ? 'height' : '',
    weightKg === null ? 'weight' : '',
  ].filter((name) => name !== '');
};

const listed = (names: readonly string[]): string =>
  [names.slice(0, -1).join(', '), ...names.slice(-1)].filter((part) => part !== '').join(' and ');

export const paceHint = (
  v: IntakeValues,
  calc: IntakeCalc | null,
  prefs: UnitPrefs,
  today: Date | null,
): string => {
  if (calc !== null) return 'Choose a goal to set its pace.';
  if (isUnderOne(v, today)) return UNDER_ONE;
  const missing = [...missingBody(v, prefs), ...(v.activity === null ? ['activity'] : [])];
  return `Enter ${listed(missing)} to set a calorie target.`;
};

const bodyNeeds = (v: IntakeValues, prefs: UnitPrefs): string => {
  const missing = missingBody(v, prefs);
  return missing.length === 0 ? ACTIVITY_NEEDS : `Needs ${listed(missing)}`;
};

const kcalText = (n: number) => `${kcal.format(n)} kcal`;
const signedKcal = (n: number) =>
  n === 0 ? '0 kcal' : `${n < 0 ? MINUS : '+'}${kcal.format(Math.abs(n))} kcal`;

export const weeklyWords = (kgPerWeek: number, unit: UnitPrefs['weight']): string => {
  const shown = formatWeeklyChange(kgPerWeek, unit);
  return shown.startsWith('0')
    ? 'No change a week'
    : shown.replace(/^[−+]/, '').replace('/wk', ' a week');
};

const line = (
  step: IntakeStep,
  name: string,
  small: string,
  figure: string | null,
  look: { total?: boolean; current?: boolean; low?: boolean } = {},
): WorkingLine => ({
  step,
  name,
  small,
  figure,
  total: look.total === true,
  current: look.current === true,
  low: look.low === true,
});

export const buildWorking = (
  v: IntakeValues,
  calc: IntakeCalc | null,
  prefs: UnitPrefs,
  today: Date | null,
): WorkingView => {
  const level = ACTIVITY_LEVELS.find((a) => a.value === v.activity);
  const goal = GOAL_PRESET_OPTIONS.find((g) => g.value === v.goal);
  const activitySmall = level === undefined ? ACTIVITY_NEEDS : `${level.label}: × ${level.value}`;
  const goalName = goal?.label ?? 'Goal and pace';
  const dateWait = (given: string) => {
    if (v.goal === 'MAINTAIN') return 'Maintain has no date';
    const hasTarget = intakeTargetKg(v, prefs) !== null;
    if (v.goal === null) return hasTarget ? 'Needs a goal' : 'Needs a goal and a target weight';
    return hasTarget ? given : 'Needs a target weight';
  };
  if (calc === null) {
    const isTooYoung = isUnderOne(v, today);
    const needs = isTooYoung ? UNDER_ONE : bodyNeeds(v, prefs);
    return {
      headline: {
        label: null,
        figure: null,
        line: isTooYoung ? `${UNDER_ONE}.` : 'The working fills in as the answers arrive.',
      },
      lines: [
        line(1, 'At rest', needs, null),
        line(2, 'Activity', activitySmall, null),
        line(2, 'To hold this weight', 'What the body burns in a day', null, { total: true }),
        line(3, goalName, v.goal === null ? 'Needs a goal' : 'Needs the figures above', null),
        line(3, 'Daily target', 'What to eat in a day', null, { total: true }),
        line(3, 'Protein', 'Set by the goal and the weight', null),
        line(3, 'Goal date', dateWait(needs), null),
      ],
    };
  }
  const p = calc.preview;
  const issue = p.safetyIssue;
  const protein = issue === null ? p.proteinG : null;
  const pace = calc.pace;
  const weightText = formatBodyWeight(calc.weightKg, prefs.weight);
  const sexWord = v.sex === 'F' ? 'Female' : 'Male';
  const at = line(
    1,
    'At rest',
    `${sexWord}, ${p.ageYears} yr, ${formatHeight(calc.heightCm, prefs.height)}, ${weightText}`,
    kcalText(p.bmrKcal),
  );
  const activity = line(2, 'Activity', activitySmall, `+${kcalText(p.tdeeKcal - p.bmrKcal)}`);
  const hold = line(
    2,
    `To hold ${weightText}`,
    'What the body burns in a day',
    kcalText(p.tdeeKcal),
    {
      total: true,
      current: pace === null || protein === null,
    },
  );
  if (pace === null || protein === null) {
    const why = issue === null ? null : NOT_COMPUTED;
    return {
      headline: {
        label: 'To hold this weight',
        figure: kcal.format(p.tdeeKcal),
        line: issue === null ? 'A goal turns this into a daily target.' : `${issue.title}.`,
      },
      lines: [
        at,
        activity,
        hold,
        line(3, goalName, why ?? 'Needs a goal', null),
        line(3, 'Daily target', why ?? 'What to eat in a day', null, { total: true }),
        line(3, 'Protein', why ?? 'Set by the goal and the weight', null),
        line(3, 'Goal date', why ?? dateWait(NOT_TOWARD_TARGET), null),
      ],
    };
  }
  const target = calc.targetKg;
  const dated = calc.goalDate;
  const moveKg = target === null ? 0 : target - calc.weightKg;
  const floor = v.sex === null ? null : calorieFloor(v.sex);
  return {
    headline: {
      label: 'Daily target',
      figure: kcal.format(p.targetKcal),
      line: `${protein} g protein${
        dated === null || target === null
          ? ''
          : ` · ${formatBodyWeight(target, prefs.weight)} around ${formatDateWithYear(dated).replaceAll(' ', NBSP)}`
      }`,
    },
    lines: [
      at,
      activity,
      hold,
      line(
        3,
        v.goal === 'MAINTAIN' ? goalName : `${goalName}, ${pace.label.toLowerCase()}`,
        weeklyWords(p.expectedWeeklyDeltaKg, prefs.weight),
        signedKcal(p.targetKcal - p.tdeeKcal),
      ),
      line(
        3,
        'Daily target',
        floor === null ? 'What to eat in a day' : `Safe minimum ${kcalText(floor)}`,
        kcalText(p.targetKcal),
        { total: true, current: true, low: p.belowSexFloor },
      ),
      line(
        3,
        'Protein',
        p.macrosDegraded ? 'Lowered to fit this target' : 'Set by the goal and the weight',
        `${protein} g`,
      ),
      line(
        3,
        'Goal date',
        dated === null
          ? dateWait(NOT_TOWARD_TARGET)
          : `${oneDecimal.format(formatWeight(Math.abs(moveKg), prefs.weight).value)} ${prefs.weight} ${
              moveKg < 0 ? 'to lose' : 'to gain'
            }, ${formatGoalEta(p.etaWeeks).toLowerCase()}`,
        dated === null ? null : formatDateWithYear(dated),
      ),
    ],
  };
};
