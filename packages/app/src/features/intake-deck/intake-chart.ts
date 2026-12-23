import type { GoalPreset } from '@gymos/core/nutrition';
import { KG_PER_LB, type UnitPrefs } from '@gymos/core/units';
import { gdChartY, type GdChartModel, type GdPct, type GdWeighInChartProps } from '@gymos/ui';
import { daysAgo, formatDateWithYear } from '../../lib/format/dates';
import { formatBodyWeight } from '../../lib/format/units';
import type { IntakeCalc } from './intake-preview';

const MIN_SPAN = 2;

export type IntakeChartView = {
  model: GdChartModel;
  kind: GdWeighInChartProps['kind'];
  start: readonly string[];
  end: string | null;
  note: string | null;
};

const noteFor = (preset: GoalPreset | null, calc: IntakeCalc): string => {
  if (calc.preview.safetyIssue !== null) return `${calc.preview.safetyIssue.title}.`;
  if (preset === 'MAINTAIN') return 'Maintain holds this weight: there is no goal date.';
  if (preset !== null && calc.targetKg !== null)
    return 'This pace does not move toward the target weight.';
  return 'The path ahead draws once a goal and a target weight are set.';
};

const scaleFor = (a: number, b: number): GdChartModel['scale'] => {
  const low = Math.min(a, b);
  const high = Math.max(a, b);
  const span = Math.max(high - low, MIN_SPAN);
  return { lo: (low + high - span) / 2, span, low, high };
};

export const buildIntakeChart = (
  preset: GoalPreset | null,
  calc: IntakeCalc,
  prefs: UnitPrefs,
  today: Date,
): IntakeChartView => {
  const { preview, weightKg, targetKg } = calc;
  const inUnit = (kg: number) => (prefs.weight === 'lb' ? kg / KG_PER_LB : kg);
  const weight = inUnit(weightKg);
  const startText = formatBodyWeight(weightKg, prefs.weight);
  const date = preview.safetyIssue === null ? preview.estimatedTargetDate : null;
  if (preset === null || targetKg === null || date === null) {
    const scale = scaleFor(weight, weight);
    const dot: GdPct = [0, gdChartY(weight, scale.lo, scale.span)];
    return {
      model: {
        scale,
        line: [dot],
        dot,
        goalY: dot[1],
        goalOpacity: 0,
        goalLabel: '',
        planned: [dot, dot],
        fromHere: [dot, dot],
        goalDot: dot,
        journey: 0,
        dates: [{ x: 0, text: 'Today', align: 'start' }],
        name: `${startText} today. No goal date yet`,
      },
      kind: 'ink',
      start: [`${startText} today`],
      end: null,
      note: noteFor(preset, calc),
    };
  }
  const target = inUnit(targetKg);
  const scale = scaleFor(weight, target);
  const goalY = gdChartY(target, scale.lo, scale.span);
  const dot: GdPct = [0, gdChartY(weight, scale.lo, scale.span)];
  const isHot = preview.belowSexFloor || preview.beyondRecommended;
  const aggressiveDate = isHot ? calc.aggressiveDate : null;
  const daysTo = (day: string) => Math.max(0, -daysAgo(day, today));
  const ends = aggressiveDate === null ? [date] : [date, aggressiveDate];
  const span = Math.max(...ends.map(daysTo));
  const xOf = (day: string) => (span === 0 ? 100 : (daysTo(day) / span) * 100);
  const goalDot: GdPct = [xOf(date), goalY];
  const targetText = formatBodyWeight(targetKg, prefs.weight);
  const by = `${targetText} by ${formatDateWithYear(date)}`;
  return {
    model: {
      scale,
      line: [dot],
      dot,
      goalY,
      goalOpacity: weight === target ? 0 : 1,
      goalLabel: `Goal ${targetText}`,
      planned: [dot, aggressiveDate === null ? dot : [xOf(aggressiveDate), goalY]],
      fromHere: [dot, goalDot],
      goalDot,
      journey: 1,
      dates: [
        { x: 0, text: 'Today', align: 'start' },
        ...ends
          .map((day) => ({ x: xOf(day), text: formatDateWithYear(day) }))
          .sort((a, b) => a.x - b.x)
          .map((d) => (d.x === 100 ? { ...d, align: 'end' as const } : d)),
      ],
      name: `The path ahead: ${startText} today to ${by}`,
    },
    kind: isHot ? 'flag' : 'ink',
    start:
      aggressiveDate === null
        ? [`${startText} today`]
        : [by, `Aggressive pace: ${formatDateWithYear(aggressiveDate)}`],
    end: aggressiveDate === null ? by : null,
    note: null,
  };
};
