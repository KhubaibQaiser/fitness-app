import {
  cmToFeetInches,
  formatLength,
  formatWeight,
  KG_PER_LB,
  type HeightUnit,
  type LengthUnit,
  type WeightUnit,
} from '@gymos/core/units';
import type { GdChartUnits } from '@gymos/ui';

/**
 * Body measurements in the coach's units (`unit-prefs.ts`). Storage stays metric: each formatter takes
 * the stored kg or cm and the preference. A non-breaking space keeps a number with its unit (bug 7).
 */

const NBSP = ' ';
const MINUS = '−';
const weightDecimals = new Intl.NumberFormat('en-PK', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const oneDecimal = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 });

const finite = (value: number, what: string) => {
  if (!Number.isFinite(value)) throw new Error(`${what} is not a number: ${value}`);
  return value;
};

// Core's converters treat any unit that isn't metric as imperial; an unknown one must throw instead.
const known = <T extends string>(unit: T, allowed: readonly T[]) => {
  if (!allowed.includes(unit)) throw new Error(`Unknown unit: ${unit}`);
  return unit;
};

/** "84.5 kg", "186.3 lb" */
export const formatBodyWeight = (kg: number, unit: WeightUnit): string => {
  const shown = formatWeight(finite(kg, 'Weight'), known(unit, ['kg', 'lb']));
  return `${weightDecimals.format(shown.value)}${NBSP}${shown.unit}`;
};

export const weightText = (kg: number, units: { weight: WeightUnit }, dp = 1): string => {
  const w = formatWeight(kg, units.weight, dp);
  return `${w.value.toFixed(dp)} ${w.unit}`;
};

/** "−1.2 kg", "+0.4 kg", and "0 kg" when it rounds to nothing (never "−0.0", bug 13). */
export const formatWeightChange = (kg: number, unit: WeightUnit): string => {
  const shown = formatWeight(finite(kg, 'Weight change'), known(unit, ['kg', 'lb']));
  if (shown.value === 0) return `0${NBSP}${shown.unit}`;
  const sign = shown.value < 0 ? MINUS : '+';
  return `${sign}${weightDecimals.format(Math.abs(shown.value))}${NBSP}${shown.unit}`;
};

export const weeklyText = (kg: number, units: { weight: WeightUnit }): string => {
  const shown = formatWeight(Math.abs(kg), units.weight, 2);
  return `${shown.value} ${shown.unit} a week`;
};

export const CHART_UNITS = {
  kg: { label: 'kg', spoken: 'kilograms', perKg: 1 },
  lb: { label: 'lb', spoken: 'pounds', perKg: 1 / KG_PER_LB },
} as const satisfies Record<WeightUnit, GdChartUnits>;

/** "175 cm", "5 ft 9 in" */
export const formatHeight = (cm: number, unit: HeightUnit): string => {
  finite(cm, 'Height');
  if (known(unit, ['cm', 'ft_in']) === 'cm') return `${whole.format(cm)}${NBSP}cm`;
  const { feet, inches } = cmToFeetInches(cm);
  return `${feet}${NBSP}ft ${inches}${NBSP}in`;
};

/** Waist, hips and other circumferences: "81.3 cm", "32 in" */
export const formatCircumference = (cm: number, unit: LengthUnit): string => {
  const shown = formatLength(finite(cm, 'Circumference'), known(unit, ['cm', 'in']));
  return `${oneDecimal.format(shown.value)}${NBSP}${shown.unit}`;
};
