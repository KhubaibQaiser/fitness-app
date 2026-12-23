import type { WeightUnit } from '@gymos/contracts';
import { KG_PER_LB } from '@gymos/core/units';
import { gdPacedChartModel, type GdChartModel } from '@gymos/ui';
import { daysAgo, formatShortDate } from '../../lib/format/dates';
import { checkInDate } from './check-in-context';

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
  return gdPacedChartModel({
    weighIns: points.map((p) => ({
      day: -daysAgo(p.date, now),
      kg: p.kg,
      date: formatShortDate(p.date, today),
    })),
    weeklyKg,
    unitsPerKg: unit === 'lb' ? 1 / KG_PER_LB : 1,
    name: `Weight at the last ${points.length} check-ins, from ${checkInDate(first.date)} to ${checkInDate(last.date)}${weeklyKg === null ? '' : ', against the planned path'}`,
  });
};
