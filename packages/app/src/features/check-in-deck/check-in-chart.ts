import type { WeightUnit } from '@gymos/contracts';
import { formatWeight, KG_PER_LB } from '@gymos/core/units';
import { gdPacedChartModel, type GdChartModel } from '@gymos/ui';
import { daysAgo, formatShortDate } from '../../lib/format/dates';
import { checkInDate } from './check-in-context';

const SPOKEN = { kg: 'kilograms', lb: 'pounds' } as const;

export const checkInChart = (
  points: readonly { date: string; kg: number }[],
  weeklyKg: number | null,
  unit: WeightUnit,
  now: Date = new Date(),
): GdChartModel | null => {
  const first = points[0];
  const last = points.at(-1);
  if (first === undefined || last === undefined) return null;
  const today = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))
    .toISOString()
    .slice(0, 10);
  const weight = (kg: number) => formatWeight(kg, unit).value.toFixed(1);
  return gdPacedChartModel({
    weighIns: points.map((p) => ({
      day: -daysAgo(p.date, now),
      kg: p.kg,
      date: formatShortDate(p.date, today),
    })),
    weeklyKg,
    unitsPerKg: unit === 'lb' ? 1 / KG_PER_LB : 1,
    name: `Weight at the last ${points.length} check-ins, from ${checkInDate(first.date)} to ${checkInDate(last.date)}, from ${weight(first.kg)} to ${weight(last.kg)} ${SPOKEN[unit]}${weeklyKg === null ? '' : ', against the planned path'}`,
  });
};
