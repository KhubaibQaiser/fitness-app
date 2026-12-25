import type { LengthUnit, WeightUnit } from '@gymos/contracts';
import { cmToIn, inToCm, kgToLb, lbToKg } from '@gymos/core/units';
import { formatBodyWeight, formatWeightChange } from './format/units';

export const UNUSUAL_WEIGHT_SHARE = 0.05;

export type VitalUnits = { weight: WeightUnit; length: LengthUnit };

export const isSameUnits = (a: VitalUnits, b: VitalUnits): boolean =>
  a.weight === b.weight && a.length === b.length;

export type VitalSpec = {
  min: number;
  max: number;
  kind: 'weight' | 'length' | 'none';
  unit: string;
  whole: boolean;
};

export const SPOKEN_UNITS: Record<string, string> = {
  bpm: 'beats a minute',
  mmHg: 'millimetres of mercury',
  '%': 'percent',
  kg: 'kilograms',
  lb: 'pounds',
  cm: 'centimetres',
  in: 'inches',
};

export const vitalToShown = (metric: number, { kind }: VitalSpec, units: VitalUnits): number => {
  if (kind === 'weight' && units.weight === 'lb') return kgToLb(metric);
  if (kind === 'length' && units.length === 'in') return cmToIn(metric);
  return metric;
};

export const vitalToMetric = (shown: number, { kind }: VitalSpec, units: VitalUnits): number => {
  if (kind === 'weight' && units.weight === 'lb') return lbToKg(shown);
  if (kind === 'length' && units.length === 'in') return inToCm(shown);
  return shown;
};

export const vitalUnit = ({ kind, unit }: VitalSpec, units: VitalUnits): string => {
  if (kind === 'weight') return units.weight;
  if (kind === 'length') return units.length;
  return unit;
};

export const vitalRange = (spec: VitalSpec, units: VitalUnits): { lo: number; hi: number } => {
  const lo = vitalToShown(spec.min, spec, units);
  const hi = vitalToShown(spec.max, spec, units);
  return lo === spec.min
    ? { lo: spec.min, hi: spec.max }
    : { lo: Math.ceil(lo), hi: Math.floor(hi) };
};

export const parseReading = (text: string): number => {
  const t = text.trim();
  return /^\d+(?:[.,]\d*)?$/.test(t) ? Number(t.replace(',', '.')) : NaN;
};

export const weightProblem = (
  text: string,
  spec: VitalSpec,
  units: VitalUnits,
): string | undefined => {
  const n = parseReading(text);
  const { lo, hi } = vitalRange(spec, units);
  if (!(n > 0)) return 'Enter a valid weight';
  if (n < lo || n > hi) return `Enter a weight between ${lo} and ${hi} ${vitalUnit(spec, units)}`;
  return Number(n.toFixed(1)) === n ? undefined : 'Enter a weight with one decimal at most';
};

export const readingProblem = (
  text: string,
  spec: VitalSpec,
  units: VitalUnits,
): string | undefined => {
  const n = parseReading(text);
  const { lo, hi } = vitalRange(spec, units);
  const unit = vitalUnit(spec, units);
  if (!Number.isFinite(n)) return 'Enter a number';
  if (spec.whole && !Number.isInteger(n)) return 'Enter a whole number';
  if (n < lo || n > hi) return `Enter ${lo} to ${hi}${unit === '%' ? '' : ' '}${unit}`;
  return undefined;
};

export const readingInRange = (text: string, spec: VitalSpec, units: VitalUnits): number | null => {
  const n = parseReading(text);
  const { lo, hi } = vitalRange(spec, units);
  return n >= lo && n <= hi ? vitalToMetric(n, spec, units) : null;
};

export type WeightLine = {
  kind: 'last' | 'change' | 'same' | 'odd' | 'none';
  figure: string;
};

export const weightLine = (
  kg: number | null,
  last: { kg: number; date: string } | null,
  units: VitalUnits,
): WeightLine => {
  if (last === null) return { kind: 'none', figure: '' };
  if (kg === null) return { kind: 'last', figure: formatBodyWeight(last.kg, units.weight) };
  const figure = formatWeightChange(kg - last.kg, units.weight);
  if (Math.abs(kg - last.kg) > last.kg * UNUSUAL_WEIGHT_SHARE) return { kind: 'odd', figure };
  return figure.startsWith('0') ? { kind: 'same', figure: '' } : { kind: 'change', figure };
};
