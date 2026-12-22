import type { IntakeDraftData } from '@gymos/contracts';
import { formatLength, formatWeight, type UnitPrefs } from '@gymos/core/units';
import { ACTIVITY_LEVELS } from '../../lib/activity-levels';
import { parseConditions } from '../client-onboarding/validate-step';
import { intakeHeightCm, intakeMeasureCm, intakeTargetKg, intakeWeightKg } from './intake-numbers';
import { ACTIVITY_FACTOR } from './intake-preview';
import { blankIntake, INTAKE_MEASURES, type IntakeValues } from './intake-values';

/** Finer than the screen shows, so a number comes back as it was typed. */
const DECIMALS = 3;

/** Whether a part holds an answer: a draft holds only what was entered. */
const some = (part: object) => Object.keys(part).length > 0;

/**
 * The intake as its draft holds it (design 10.1): metric, under the create's names. The signature is never part of
 * `IntakeValues`, so it cannot reach a draft (rule 5). Text that is not a number yet has no place in the draft's
 * shape and stays on the screen only.
 */
export const intakeToDraft = (v: IntakeValues, prefs: UnitPrefs): IntakeDraftData => {
  const [name, dob, phone, email] = [v.name, v.dob, v.phone, v.email].map((t) => t.trim());
  const heightCm = intakeHeightCm(v);
  const weightKg = intakeWeightKg(v, prefs);
  const targetWeightKg = intakeTargetKg(v, prefs);
  const conditions = parseConditions(v.conditions);
  const medicalFlags = {
    ...(conditions.length === 0 ? {} : { conditions }),
    ...(v.clearance ? { physicianClearanceRequired: true } : {}),
    ...(v.pregnant ? { pregnant: true } : {}),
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
      intake: { heightDisplayUnit: v.heightUnit },
    },
    ...(some(vitals) ? { vitals } : {}),
    ...(some(goal) ? { goal } : {}),
    ...(v.dietary.length === 0 ? {} : { dietary: v.dietary }),
  };
};

const shown = (value: { value: number } | null) => (value === null ? '' : String(value.value));

/** A draft back as the form's values, in the coach's units and the client's own height unit. */
export const intakeFromDraft = (data: IntakeDraftData, prefs: UnitPrefs): IntakeValues => {
  const { client = {}, vitals = {}, goal = {}, dietary = [] } = data;
  const heightUnit = client.intake?.heightDisplayUnit ?? prefs.height;
  const weight = (kg: number | undefined) =>
    shown(kg === undefined ? null : formatWeight(kg, prefs.weight, DECIMALS));
  const values: IntakeValues = {
    ...blankIntake(heightUnit),
    name: client.name ?? '',
    sex: client.sex ?? null,
    dob: client.dob ?? '',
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
  if (heightUnit === 'cm') return { ...values, heightCm: String(client.heightCm) };
  // Whole tenths of an inch before the split, so 4 ft never comes back as 3 ft 12 in.
  const tenths = Math.round((client.heightCm / 2.54) * 10);
  const ft = Math.floor(tenths / 120);
  return { ...values, heightFt: String(ft), heightIn: String((tenths - ft * 120) / 10) };
};
