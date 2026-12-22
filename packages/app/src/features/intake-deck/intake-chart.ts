import type { GoalPreset } from '@gymos/core/nutrition';
import type { UnitPrefs } from '@gymos/core/units';
import { daysAgo, formatDateWithYear } from '../../lib/format/dates';
import { formatBodyWeight } from '../../lib/format/units';
import type { IntakeCalc } from './intake-preview';

export const INTAKE_CHART_HEIGHT = 96;
const PAD = 6;
const TOP = 24;
const FOOT = INTAKE_CHART_HEIGHT - 26;

export type IntakeChartView = {
  /** The chart's spoken name. */
  name: string;
  today: { x: number; y: number; text: string; labelY: number };
  /** Null when there is no goal date; `note` then says why. */
  goal: {
    x: number;
    y: number;
    /** Past the recommended pace or under the floor. */
    hot: boolean;
    /** The end of the Aggressive pace's path, beside a hot one. */
    aggressive: { x: number; y: number } | null;
    /** The words at the right edge, the strong one first. */
    words: readonly { text: string; y: number }[];
  } | null;
  note: string | null;
};

const noteFor = (preset: GoalPreset | null, calc: IntakeCalc): string => {
  if (calc.preview.safetyIssue !== null) return `${calc.preview.safetyIssue.title}.`;
  if (preset === 'MAINTAIN') return 'Maintain holds this weight: there is no goal date.';
  if (preset !== null && calc.targetKg !== null)
    return 'This pace does not move toward the target weight.';
  return 'The path ahead draws once a goal and a target weight are set.';
};

/**
 * The path chart (design 5.13): a drawing of the working's own figures (the two weights, the preview's goal date
 * and the Aggressive pace's) in a box `width` wide. Only positions are worked out here.
 */
export const buildIntakeChart = (
  preset: GoalPreset | null,
  calc: IntakeCalc,
  prefs: UnitPrefs,
  today: Date,
  width: number,
): IntakeChartView => {
  const { preview, weightKg, targetKg } = calc;
  const start = formatBodyWeight(weightKg, prefs.weight);
  const date = preview.safetyIssue === null ? preview.estimatedTargetDate : null;
  if (preset === null || targetKg === null || date === null) {
    const y = (TOP + FOOT) / 2;
    return {
      name: `${start} today. No goal date yet`,
      today: { x: PAD, y, text: start, labelY: y - 10 },
      goal: null,
      note: noteFor(preset, calc),
    };
  }
  const hi = Math.max(weightKg, targetKg);
  const lo = Math.min(weightKg, targetKg);
  const yOf = (kg: number) =>
    hi === lo ? (TOP + FOOT) / 2 : TOP + ((hi - kg) / (hi - lo)) * (FOOT - TOP);
  const gain = targetKg > weightKg;
  const end = width - PAD;
  const startY = yOf(weightKg);
  const goalY = yOf(targetKg);
  const goalText = formatBodyWeight(targetKg, prefs.weight);
  const dateText = formatDateWithYear(date);
  const hot = preview.belowSexFloor || preview.beyondRecommended;
  const aggressiveDate = hot ? calc.aggressiveDate : null;
  const daysTo = (day: string) => Math.max(0, -daysAgo(day, today));
  const days = daysTo(date);
  const span = Math.max(days, aggressiveDate === null ? 0 : daysTo(aggressiveDate));
  return {
    name: `The path ahead: ${start} today to ${goalText} by ${dateText}`,
    today: { x: PAD, y: startY, text: start, labelY: startY + (gain ? 20 : -10) },
    goal: {
      x: span === 0 ? end : PAD + (end - PAD) * (days / span),
      y: goalY,
      hot,
      aggressive: aggressiveDate === null ? null : { x: end, y: goalY },
      words:
        aggressiveDate === null
          ? [
              { text: goalText, y: goalY - 12 },
              { text: dateText, y: INTAKE_CHART_HEIGHT - 4 },
            ]
          : [
              { text: `${goalText} by ${dateText}`, y: gain ? FOOT - 22 : 14 },
              {
                text: `Aggressive pace: ${formatDateWithYear(aggressiveDate)}`,
                y: gain ? FOOT - 6 : 30,
              },
            ],
    },
    note: null,
  };
};
