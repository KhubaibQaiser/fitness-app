import { targetWeightFloors, type TargetWeightFloors } from '@gymos/core/nutrition';
import { kgToLb, type UnitPrefs } from '@gymos/core/units';
import { calendarDateOf, deviceDayOf } from '../../lib/format/dates';
import { readHeight } from '../../lib/height-schema';
import { resolveHeightCmInput } from '../../lib/height-units';
import { lowTargetProblem } from '../../lib/low-target-weight';
import { resolveLengthCm, resolveWeightKg } from '../client-onboarding/validate-step';
import type { IntakeMeasureKey, IntakeValues } from './intake-values';

export const intakeHeightCm = (v: IntakeValues, prefs: UnitPrefs): number | null =>
  resolveHeightCmInput(prefs.height, { cm: v.heightCm, ft: v.heightFt, inches: v.heightIn });

export const checkedIntakeHeight = (v: IntakeValues, prefs: UnitPrefs) =>
  readHeight(prefs.height, { cm: v.heightCm, feet: v.heightFt, inches: v.heightIn });

export const intakeWeightKg = (v: IntakeValues, prefs: UnitPrefs): number | null =>
  resolveWeightKg(v.weight, prefs);

export const intakeBody = (v: IntakeValues, prefs: UnitPrefs) => {
  const weightKg = intakeWeightKg(v, prefs);
  return {
    heightCm: checkedIntakeHeight(v, prefs).cm,
    weightKg: weightKg === null || weightKg < 20 || weightKg > 400 ? null : weightKg,
  };
};

export const intakeTargetKg = (v: IntakeValues, prefs: UnitPrefs): number | null =>
  resolveWeightKg(v.targetWeight, prefs);

export const intakeTargetFloors = (
  v: IntakeValues,
  prefs: UnitPrefs,
  today: Date,
): TargetWeightFloors | null => {
  const dob = v.dob.trim();
  if (calendarDateOf(dob) === null) return null;
  const day = deviceDayOf(today).toISOString().slice(0, 10);
  return targetWeightFloors(intakeBody(v, prefs).heightCm, dob, day);
};

export const intakeHoldKg = (
  v: IntakeValues,
  prefs: UnitPrefs,
  today: Date | null,
): number | null => {
  const kg = intakeWeightKg(v, prefs);
  if (v.goal !== 'MAINTAIN' || kg === null || v.targetWeight.trim() !== '') return null;
  const floors = today === null ? null : intakeTargetFloors(v, prefs, today);
  return lowTargetProblem(kg, floors, prefs.weight) === undefined ? kg : null;
};

export const intakeMeasureCm = (
  v: IntakeValues,
  key: IntakeMeasureKey,
  prefs: UnitPrefs,
): number | null => resolveLengthCm(v[key], prefs);

export const weightBounds = (unit: UnitPrefs['weight']): { lo: number; hi: number } =>
  unit === 'kg' ? { lo: 20, hi: 400 } : { lo: Math.ceil(kgToLb(20)), hi: Math.floor(kgToLb(400)) };
