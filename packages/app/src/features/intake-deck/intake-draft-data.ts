import type { IntakeDraftData } from '@gymos/contracts';
import { formatLength, formatWeight, type UnitPrefs } from '@gymos/core/units';
import { ACTIVITY_LEVELS } from '../../lib/activity-levels';
import { calendarDateOf, deviceDayOf } from '../../lib/format/dates';
import { heightInUnit, heightText, lengthInUnit, weightInUnit } from '../../lib/typed-units';
import { parseConditions } from '../client-onboarding/validate-step';
import { intakeHeightCm, intakeMeasureCm, intakeTargetKg, intakeWeightKg } from './intake-numbers';
import { ACTIVITY_FACTOR } from './intake-preview';
import { blankIntake, INTAKE_MEASURES, type IntakeValues } from './intake-values';

const DECIMALS = 3;

const some = (part: object) => Object.keys(part).length > 0;

export const intakeToDraft = (v: IntakeValues, prefs: UnitPrefs): IntakeDraftData => {
  const [name, dob, phone, email] = [v.name, v.dob, v.phone, v.email].map((t) => t.trim());
  const heightCm = intakeHeightCm(v, prefs);
  const weightKg = intakeWeightKg(v, prefs);
  const targetWeightKg = intakeTargetKg(v, prefs);
  const conditions = parseConditions(v.conditions);
  const medicalFlags = {
    ...(conditions.length === 0 ? {} : { conditions }),
    ...(v.clearance ? { physicianClearanceRequired: true } : {}),
    ...(v.sex === 'F' ? { pregnant: v.pregnant } : {}),
  };
  const vitals: NonNullable<IntakeDraftData['vitals']> = weightKg === null ? {} : { weightKg };
  for (const [key] of INTAKE_MEASURES) {
    const cm = intakeMeasureCm(v, key, prefs);
    if (cm !== null) vitals[key] = cm;
  }
  const goal = {
    ...(v.goal === null ? {} : { preset: v.goal, rate: v.rate }),
    ...(targetWeightKg === null ? {} : { targetWeightKg }),
    ...(v.targetKcal === null ? {} : { targetKcal: v.targetKcal }),
  };
  return {
    client: {
      ...(name ? { name } : {}),
      ...(v.sex === null ? {} : { sex: v.sex }),
      ...(dob ? { dob } : {}),
      ...(phone ? { phone } : {}),
      ...(email ? { email } : {}),
      ...(heightCm === null ? {} : { heightCm }),
      ...(v.activity === null ? {} : { activityLevel: ACTIVITY_FACTOR[v.activity] }),
      ...(some(medicalFlags) ? { medicalFlags } : {}),
    },
    ...(some(vitals) ? { vitals } : {}),
    ...(some(goal) ? { goal } : {}),
    ...(v.dietary.length === 0 ? {} : { dietary: v.dietary }),
  };
};

const shown = (value: { value: number } | null) => (value === null ? '' : String(value.value));

const OLDEST_YEARS = 120;

const isBirthDate = (text: string, now: Date): boolean => {
  const born = calendarDateOf(text);
  if (born === null) return false;
  const today = deviceDayOf(now);
  const oldest = new Date(today);
  oldest.setUTCFullYear(today.getUTCFullYear() - OLDEST_YEARS);
  return born >= oldest && born <= today;
};

export const intakeFromDraft = (
  data: IntakeDraftData,
  prefs: UnitPrefs,
  today: Date,
): IntakeValues => {
  const { client = {}, vitals = {}, goal = {}, dietary = [] } = data;
  const weight = (kg: number | undefined) =>
    shown(kg === undefined ? null : formatWeight(kg, prefs.weight, DECIMALS));
  const values: IntakeValues = {
    ...blankIntake(),
    name: client.name ?? '',
    sex: client.sex ?? null,
    dob: client.dob !== undefined && isBirthDate(client.dob, today) ? client.dob : '',
    phone: client.phone ?? '',
    email: client.email ?? '',
    weight: weight(vitals.weightKg),
    activity:
      ACTIVITY_LEVELS.find((a) => ACTIVITY_FACTOR[a.value] === client.activityLevel)?.value ?? null,
    goal: goal.preset ?? null,
    rate: goal.rate ?? 'STANDARD',
    targetWeight: weight(goal.targetWeightKg),
    targetKcal: goal.targetKcal ?? null,
    conditions: client.medicalFlags?.conditions?.join(', ') ?? '',
    clearance: client.medicalFlags?.physicianClearanceRequired ?? false,
    pregnant: client.medicalFlags?.pregnant ?? false,
    dietary,
  };
  for (const [key] of INTAKE_MEASURES) {
    const cm = vitals[key];
    if (cm !== undefined) values[key] = shown(formatLength(cm, prefs.length, DECIMALS));
  }
  if (client.heightCm === undefined) return values;
  const { cm, ft, inches } = heightText(client.heightCm, prefs.height);
  return { ...values, heightCm: cm, heightFt: ft, heightIn: inches };
};

export const intakeInUnits = (v: IntakeValues, from: UnitPrefs, to: UnitPrefs): IntakeValues => {
  const height = heightInUnit(
    { cm: v.heightCm, ft: v.heightFt, inches: v.heightIn },
    from.height,
    to.height,
  );
  const next: IntakeValues = {
    ...v,
    heightCm: height.cm,
    heightFt: height.ft,
    heightIn: height.inches,
    weight: weightInUnit(v.weight, from.weight, to.weight, DECIMALS),
    targetWeight: weightInUnit(v.targetWeight, from.weight, to.weight, DECIMALS),
  };
  for (const [key] of INTAKE_MEASURES)
    next[key] = lengthInUnit(v[key], from.length, to.length, DECIMALS);
  return next;
};
