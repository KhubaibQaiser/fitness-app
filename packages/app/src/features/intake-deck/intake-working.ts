import { calorieFloor } from '@gymos/core/nutrition';
import { formatWeight, type UnitPrefs } from '@gymos/core/units';
import { ACTIVITY_LEVELS } from '../../lib/activity-levels';
import { formatDateWithYear } from '../../lib/format/dates';
import { formatWeeklyChange } from '../../lib/format/pace';
import { formatBodyWeight, formatHeight } from '../../lib/format/units';
import { GOAL_PRESET_OPTIONS } from '../../lib/goal-options';
import { formatGoalEta } from '../../lib/goal-preview';
import type { IntakeCalc } from './intake-preview';
import type { IntakeStep, IntakeValues } from './intake-values';

export type WorkingLine = {
  /** The step that sets it: the line is a way back there once that step was reached (5.5, O441). */
  step: IntakeStep;
  name: string;
  small: string;
  /** Null: no figure yet, drawn as an en dash. */
  figure: string | null;
  /** Lines 3 and 5 (the stronger rule above). */
  total: boolean;
  /** The current total, at weight 650. */
  current: boolean;
  /** A target under the safe minimum: the figure in `flag`. */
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

const kcalText = (n: number) => `${kcal.format(n)} kcal`;
const signedKcal = (n: number) =>
  n === 0 ? '0 kcal' : `${n < 0 ? MINUS : '+'}${kcal.format(Math.abs(n))} kcal`;

/** "0.37 kg a week" from the shipped "−0.37 kg/wk"; "No change a week" for none (5.5, 5.21). */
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

/**
 * The working (design 5.5): the headline and the seven lines, worded from the shipped preview's figures. The device
 * only takes differences of those figures and turns weights into the coach's unit. When the shipped code refuses
 * the calculation no target, protein or date is shown from the fallback figures the preview still carries.
 */
export const buildWorking = (
  v: IntakeValues,
  calc: IntakeCalc | null,
  prefs: UnitPrefs,
): WorkingView => {
  const level = ACTIVITY_LEVELS.find((a) => a.value === v.activity);
  const goal = GOAL_PRESET_OPTIONS.find((g) => g.value === v.goal);
  const activitySmall =
    level === undefined ? 'Needs an activity level' : `${level.label}: × ${level.value}`;
  const goalName = goal?.label ?? 'Goal and pace';
  const dateWait =
    v.goal === 'MAINTAIN' ? 'Maintain has no date' : 'Needs a goal and a target weight';
  if (calc === null) {
    return {
      headline: { label: null, figure: null, line: 'The working fills in as the answers arrive.' },
      lines: [
        line(1, 'At rest', 'Needs sex, date of birth, height and weight', null),
        line(2, 'Activity', activitySmall, null),
        line(2, 'To hold this weight', 'What the body burns in a day', null, { total: true }),
        line(3, goalName, 'Needs a goal', null),
        line(3, 'Daily target', 'What to eat in a day', null, { total: true }),
        line(3, 'Protein', 'Set by the goal and the weight', null),
        line(3, 'Goal date', dateWait, null),
      ],
    };
  }
  const p = calc.preview;
  const issue = p.safetyIssue;
  // A target only with its protein: without one (only when refused today) the working holds the TDEE.
  const protein = issue === null ? p.proteinG : null;
  const pace = calc.pace;
  const weightText = formatBodyWeight(calc.weightKg, prefs.weight);
  const sexWord = v.sex === 'F' ? 'Female' : 'Male';
  const at = line(
    1,
    'At rest',
    `${sexWord}, ${p.ageYears} yr, ${formatHeight(calc.heightCm, v.heightUnit)}, ${weightText}`,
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
        line(3, 'Goal date', why ?? dateWait, null),
      ],
    };
  }
  const target = calc.targetKg;
  const dated = p.estimatedTargetDate !== null && target !== null ? p.estimatedTargetDate : null;
  const moveKg = target === null ? 0 : target - calc.weightKg;
  const floor = v.sex === null ? null : calorieFloor(v.sex);
  return {
    headline: {
      label: 'Daily target',
      figure: kcal.format(p.targetKcal),
      line: `${protein} g protein${
        dated === null || target === null
          ? ''
          : ` · ${formatBodyWeight(target, prefs.weight)} around ${formatDateWithYear(dated)}`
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
          ? dateWait
          : `${oneDecimal.format(formatWeight(Math.abs(moveKg), prefs.weight).value)} ${prefs.weight} ${
              moveKg < 0 ? 'to lose' : 'to gain'
            }, ${formatGoalEta(p.etaWeeks).toLowerCase()}`,
        dated === null ? null : formatDateWithYear(dated),
      ),
    ],
  };
};
