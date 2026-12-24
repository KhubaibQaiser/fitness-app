import { kgToLb, type UnitPrefs } from '@gymos/core/units';
import { resolveHeightCmInput } from '../../lib/height-units';
import { resolveLengthCm, resolveWeightKg } from '../client-onboarding/validate-step';
import type { IntakeMeasureKey, IntakeValues } from './intake-values';

export const intakeHeightCm = (v: IntakeValues): number | null =>
  resolveHeightCmInput(v.heightUnit, { cm: v.heightCm, ft: v.heightFt, inches: v.heightIn });

export const intakeWeightKg = (v: IntakeValues, prefs: UnitPrefs): number | null =>
  resolveWeightKg(v.weight, prefs);

export const intakeBody = (v: IntakeValues, prefs: UnitPrefs) => {
  const heightCm = intakeHeightCm(v);
  const weightKg = intakeWeightKg(v, prefs);
  return {
    heightCm: heightCm === null || heightCm < 100 || heightCm > 305 ? null : heightCm,
    weightKg: weightKg === null || weightKg < 20 || weightKg > 400 ? null : weightKg,
  };
};

export const intakeTargetKg = (v: IntakeValues, prefs: UnitPrefs): number | null =>
  resolveWeightKg(v.targetWeight, prefs);

export const intakeMeasureCm = (
  v: IntakeValues,
  key: IntakeMeasureKey,
  prefs: UnitPrefs,
): number | null => resolveLengthCm(v[key], prefs);

export const weightBounds = (unit: UnitPrefs['weight']): { lo: number; hi: number } =>
  unit === 'kg' ? { lo: 20, hi: 400 } : { lo: Math.ceil(kgToLb(20)), hi: Math.floor(kgToLb(400)) };
