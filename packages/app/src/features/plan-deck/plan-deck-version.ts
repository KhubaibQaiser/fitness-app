import type { PlanResult, PlanWithItems, WeightUnit } from '@gymos/contracts';
import { ADAPTIVE } from '@gymos/core/nutrition';
import { formatWeight } from '@gymos/core/units';
import type { GdChartModel, GdWeighIn } from '@gymos/ui';
import { formatDate, NBSP } from '../../lib/format/dates';
import { checkInChart } from '../check-in-deck/check-in-chart';
import { changeWords, paceWords, plannedWords } from '../check-in-deck/weight-progress-words';
import { capital, foodText, LETTERS, mealNames, mealsOf } from './plan-deck-view';

export type PlanDeckFact = { label: string; value: string; flag?: true };

const GOAL_NAME = {
  LOSE: 'Weight loss',
  GAIN: 'Weight gain',
  MAINTAIN: 'Maintenance',
  RECOMP: 'Recomposition',
} as const;
const SPOKEN = { kg: 'kilograms', lb: 'pounds' } as const;

export const versionFacts = (
  { progress: { change, pace }, enoughData, tooEarlyToTell, rapidLoss, goal, checkIns }: PlanResult,
  unit: WeightUnit,
): PlanDeckFact[] => {
  const words = pace === null ? [] : paceWords(pace, unit, false).map((w) => w.t);
  const range = (words.at(-1) ?? '').replace(/^, /, '').replace(/\.$/, '');
  return [
    ...(goal === null ? [] : [{ label: 'Goal', value: GOAL_NAME[goal.preset] }]),
    ...(rapidLoss ? [{ label: 'Warning', value: 'Rapid weight loss', flag: true as const }] : []),
    {
      label: 'Change',
      value: change === null ? 'Not enough weigh-ins yet' : changeWords(change, unit),
    },
    {
      label: 'Pace',
      value:
        pace === null
          ? `Shows from ${ADAPTIVE.paceMinWeighIns} weigh-ins over ${ADAPTIVE.paceMinSpanDays} days`
          : words.slice(0, -1).join(''),
    },
    ...(range === ''
      ? []
      : [{ label: 'Range', value: `${capital(range)}${enoughData ? '' : '. Early estimate'}` }]),
    ...(enoughData && tooEarlyToTell
      ? [
          {
            label: '',
            value:
              'Too early to tell from no change. Weighing in more often makes it clear sooner.',
          },
        ]
      : []),
    ...(goal === null
      ? []
      : [
          {
            label: 'Planned',
            value: capital(
              `${goal.estimated && goal.expectedWeeklyDeltaKg !== 0 ? 'about ' : ''}${plannedWords(goal.expectedWeeklyDeltaKg, unit).replace(/^Planned: /, '')}`,
            ),
          },
        ]),
    { label: 'Check-ins done', value: `${checkIns.done} of ${checkIns.expected}` },
  ];
};

export type PlanDeckVersionChart = {
  model: GdChartModel | null;
  legend: string | null;
  weighIns: GdWeighIn[];
};

export const versionChart = (
  { weighIns, goal }: PlanResult,
  unit: WeightUnit,
  now: Date = new Date(),
): PlanDeckVersionChart | null => {
  const first = weighIns[0];
  const last = weighIns.at(-1);
  if (weighIns.length > 1 && first?.date === last?.date) return null;
  const drawn = checkInChart(
    weighIns.map((w) => ({ date: w.date, kg: w.weightKg })),
    goal?.expectedWeeklyDeltaKg ?? null,
    unit,
    now,
  );
  if (drawn === null || first === undefined || last === undefined)
    return {
      model: null,
      legend: null,
      weighIns: weighIns.map((w) => ({ kg: w.weightKg, date: formatDate(w.date) })),
    };
  const [from, to] = [first, last].map((w) => formatWeight(w.weightKg, unit).value.toFixed(1));
  return {
    model: {
      ...drawn,
      name: `Weight over the last ${weighIns.length} weigh-ins, ${formatDate(first.date)} to ${formatDate(last.date)}: ${from} to ${to} ${SPOKEN[unit]}${goal === null ? '' : ', against the planned pace'}`,
    },
    legend: `${from} to ${to}${NBSP}${unit}`,
    weighIns: [],
  };
};

const MOST_BARS = 12;

export const versionAdherence = (ratings: PlanResult['ratings']) => ({
  heading:
    ratings.length > MOST_BARS
      ? `Adherence at the last ${MOST_BARS} check-ins, out of 5`
      : 'Adherence at each check-in, out of 5',
  bars: ratings.slice(-MOST_BARS),
});

export type PlanDeckVersionMeal = { key: string; label: string; lines: string[] };

export const versionMeals = (plan: PlanWithItems): PlanDeckVersionMeal[] => {
  const meals = mealsOf(plan);
  const names = mealNames(meals.map(({ slot }) => slot));
  return meals.map(({ mealIndex, slot }, place) => {
    const mine = plan.items.filter((i) => i.mealIndex === mealIndex);
    const options = [...new Set(mine.map((i) => i.day))].sort((a, b) => a - b);
    return {
      key: String(mealIndex),
      label: names[place] ?? slot,
      lines: options.map((option, at) => {
        const foods = mine
          .filter((i) => i.day === option)
          .sort((a, b) => a.position - b.position)
          .map(foodText);
        return `${LETTERS[at] ?? option}: ${foods.join(', ')}`;
      }),
    };
  });
};
