import {
  formatLength,
  formatWeight,
  parseLength,
  parseWeight,
  type HeightUnit,
  type LengthUnit,
  type WeightUnit,
} from '@gymos/core/units';
import { cmToFtIn, parsePositive, resolveHeightCmInput } from './height-units';

export type HeightText = { cm: string; ft: string; inches: string };

export const heightText = (cm: number, unit: HeightUnit): HeightText => {
  if (unit === 'cm') return { cm: String(cm), ft: '', inches: '' };
  const { ft, inches } = cmToFtIn(cm);
  return { cm: '', ft: String(ft), inches: String(inches) };
};

export const heightInUnit = (typed: HeightText, from: HeightUnit, to: HeightUnit): HeightText => {
  if (from === to) return typed;
  const cm = resolveHeightCmInput(from, typed);
  return cm === null ? { cm: '', ft: '', inches: '' } : heightText(cm, to);
};

export const weightInUnit = (
  typed: string,
  from: WeightUnit,
  to: WeightUnit,
  decimals = 1,
): string => {
  const n = parsePositive(typed);
  if (from === to || n === null) return typed;
  return String(formatWeight(parseWeight(n, from), to, decimals).value);
};

export const lengthInUnit = (
  typed: string,
  from: LengthUnit,
  to: LengthUnit,
  decimals = 1,
): string => {
  const n = parsePositive(typed);
  if (from === to || n === null) return typed;
  return String(formatLength(parseLength(n, from), to, decimals).value);
};
