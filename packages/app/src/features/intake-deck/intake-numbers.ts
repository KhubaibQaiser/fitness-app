import { kgToLb, type UnitPrefs } from '@gymos/core/units';
import { resolveHeightCmInput } from '../../lib/height-units';
import { resolveLengthCm, resolveWeightKg } from '../client-onboarding/validate-step';
import type { IntakeMeasureKey, IntakeValues } from './intake-values';

/** The height in centimetres from the client's own height unit (design 4), or null. */
export const intakeHeightCm = (v: IntakeValues): number | null =>
  resolveHeightCmInput(v.heightUnit, { cm: v.heightCm, ft: v.heightFt, inches: v.heightIn });

/** The weight in kilograms from the coach's unit, or null. */
export const intakeWeightKg = (v: IntakeValues, prefs: UnitPrefs): number | null =>
  resolveWeightKg(v.weight, prefs);

export const intakeTargetKg = (v: IntakeValues, prefs: UnitPrefs): number | null =>
  resolveWeightKg(v.targetWeight, prefs);

export const intakeMeasureCm = (
  v: IntakeValues,
  key: IntakeMeasureKey,
  prefs: UnitPrefs,
): number | null => resolveLengthCm(v[key], prefs);

/** The metric bounds turned inward to whole units, the check-in's built pattern (5.21). */
export const weightBounds = (unit: UnitPrefs['weight']): { lo: number; hi: number } =>
  unit === 'kg' ? { lo: 20, hi: 400 } : { lo: Math.ceil(kgToLb(20)), hi: Math.floor(kgToLb(400)) };
