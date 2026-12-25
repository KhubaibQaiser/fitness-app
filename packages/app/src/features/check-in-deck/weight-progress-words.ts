import type { WeightProgress, WeightUnit } from '@gymos/contracts';
import { formatWeight } from '@gymos/core/units';
import { NBSP } from '../../lib/format/dates';

export type CheckInWords = readonly { t: string; b?: true }[];

type Change = NonNullable<WeightProgress['change']>;
type Pace = NonNullable<WeightProgress['pace']>;

const rounded = (kg: number, unit: WeightUnit): number =>
  Math.sign(kg) * formatWeight(Math.abs(kg), unit, 1).value;

const amount = (n: number, unit: WeightUnit, dp = 1): string =>
  `${Math.abs(n).toFixed(dp)}${NBSP}${unit}`;

const dayWords = (days: number): string => `${days} ${days === 1 ? 'day' : 'days'}`;

export const weighedOver = (weighIns: number, days: number): string =>
  `${weighIns} over ${dayWords(Math.floor(days))}`;

export const changeWords = ({ changeKg, days }: Change, unit: WeightUnit): string => {
  const span = `in ${dayWords(Math.round(days))}`;
  const change = rounded(changeKg, unit);
  if (change === 0) return `No change ${span}`;
  return `${amount(change, unit)} ${change < 0 ? 'down' : 'up'} ${span}`;
};

const rangeWords = (pace: Pace, unit: WeightUnit): string => {
  const low = rounded(pace.lowKgPerWeek, unit);
  const high = rounded(pace.highKgPerWeek, unit);
  if (low === 0 && high === 0) return '';
  if (high === 0) return `, between no change and ${amount(low, unit)} down`;
  if (low === 0) return `, between no change and ${amount(high, unit)} up`;
  if (low < 0 && high > 0)
    return `, between ${amount(low, unit)} down and ${amount(high, unit)} up`;
  const ends = [Math.abs(low), Math.abs(high)].sort((a, b) => a - b);
  return `, between ${ends.map((n) => n.toFixed(1)).join(' and ')}`;
};

export const paceWords = (pace: Pace, unit: WeightUnit, early: boolean): CheckInWords => {
  const rate = rounded(pace.kgPerWeek, unit);
  const range = `${rangeWords(pace, unit)}.${early ? ' Early estimate.' : ''}`;
  if (rate === 0) return [{ t: 'Holding steady' }, { t: range }];
  return [
    { t: rate < 0 ? 'Losing about ' : 'Gaining about ' },
    { t: `${amount(rate, unit)} a week`, b: true },
    { t: range },
  ];
};

export const estimateWords = (kgPerWeek: number, unit: WeightUnit): string => {
  const rate = rounded(kgPerWeek, unit);
  return `about ${rate < 0 ? '−' : ''}${amount(rate, unit)} a week`;
};

export const plannedWords = (kgPerWeek: number, unit: WeightUnit): string =>
  kgPerWeek === 0
    ? 'Planned: hold weight'
    : `Planned: ${amount(formatWeight(Math.abs(kgPerWeek), unit, 2).value, unit, 2)} a week ${kgPerWeek < 0 ? 'down' : 'up'}`;
