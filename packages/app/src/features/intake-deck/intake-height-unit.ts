import type { HeightUnit } from '@gymos/core/units';
import { cmToFtIn } from '../../lib/height-units';
import { intakeHeightCm } from './intake-numbers';
import type { IntakeValues } from './intake-values';

/**
 * Switching the height unit converts a height already entered (design 4): to whole centimetres, or to feet and
 * inches from the nearest inch.
 */
export const switchHeightUnit = (v: IntakeValues, unit: HeightUnit): Partial<IntakeValues> => {
  const cm = intakeHeightCm(v);
  if (cm === null) return { heightUnit: unit };
  if (unit === 'cm') return { heightUnit: unit, heightCm: String(Math.round(cm)) };
  const inches = Math.round(cm / 2.54);
  const { ft } = cmToFtIn(inches * 2.54);
  return { heightUnit: unit, heightFt: String(ft), heightIn: String(inches - ft * 12) };
};
