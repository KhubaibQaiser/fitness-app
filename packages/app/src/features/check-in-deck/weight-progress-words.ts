import type { WeightProgress, WeightUnit } from '@gymos/contracts';
import { formatWeight } from '@gymos/core/units';

export type CheckInWords = readonly { t: string; b?: true }[];

type Change = NonNullable<WeightProgress['change']>;
type Pace = NonNullable<WeightProgress['pace']>;

export const weightWords = (kg: number, unit: WeightUnit, dp: number): string =>
  `${formatWeight(kg, unit, dp).value.toFixed(dp)} ${unit}`;

const rounded = (kg: number, unit: WeightUnit): number => formatWeight(kg, unit, 1).value;

export const weighedOver = (weighIns: number, days: number): string =>
  `${weighIns} over ${Math.floor(days)} days`;

export const changeWords = ({ changeKg, days }: Change, unit: WeightUnit): string => {
  const whole = Math.floor(days);
  const span = `in ${whole} ${whole === 1 ? 'day' : 'days'}`;
  const change = rounded(changeKg, unit);
  if (change === 0) return `No change ${span}`;
  return `${weightWords(Math.abs(changeKg), unit, 1)} ${change < 0 ? 'down' : 'up'} ${span}`;
};

const rangeWords = (pace: Pace, unit: WeightUnit): string => {
  const low = rounded(pace.lowKgPerWeek, unit);
  const high = rounded(pace.highKgPerWeek, unit);
  if (low < 0 && high > 0)
    return `between ${Math.abs(low).toFixed(1)} ${unit} down and ${high.toFixed(1)} ${unit} up`;
  const ends = [Math.abs(low), Math.abs(high)].sort((a, b) => a - b);
  return `between ${ends.map((n) => n.toFixed(1)).join(' and ')}`;
};

export const paceWords = (pace: Pace, unit: WeightUnit, early: boolean): CheckInWords => {
  const rate = rounded(pace.kgPerWeek, unit);
  const range = `, ${rangeWords(pace, unit)}.${early ? ' Early estimate.' : ''}`;
  if (rate === 0) return [{ t: 'Holding steady' }, { t: range }];
  return [
    { t: rate < 0 ? 'Losing about ' : 'Gaining about ' },
    { t: `${weightWords(Math.abs(pace.kgPerWeek), unit, 1)} a week`, b: true },
    { t: range },
  ];
};

export const plannedWords = (kgPerWeek: number, unit: WeightUnit): string =>
  kgPerWeek === 0
    ? 'Planned: hold weight'
    : `Planned: ${weightWords(Math.abs(kgPerWeek), unit, 2)} a week ${kgPerWeek < 0 ? 'down' : 'up'}`;
