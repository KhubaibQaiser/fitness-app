import type { UnitPrefs } from '@gymos/core/units';
import { HEIGHT_ENDS, INCHES_SENTENCE } from '../../lib/height-schema';
import { lowTargetProblem } from '../../lib/low-target-weight';
import { isEmail, resolvePhoneE164 } from '../client-onboarding/validate-step';
import {
  checkedIntakeHeight,
  intakeMeasureCm,
  intakeTargetFloors,
  intakeTargetKg,
  intakeWeightKg,
  weightBounds,
} from './intake-numbers';
import { INTAKE_MEASURES, type IntakeStep, type IntakeValues } from './intake-values';

export type IntakeFieldId =
  | 'name'
  | 'sex'
  | 'dob'
  | 'phone'
  | 'email'
  | 'height'
  | 'weight'
  | 'activity'
  | 'goal'
  | 'targetWeight'
  | 'conditions'
  | 'dietary'
  | 'signature'
  | (typeof INTAKE_MEASURES)[number][0];

export type IntakeErrors = Partial<Record<IntakeFieldId, string>>;

const NAME_MAX = 120;

const nameTooLong = (name: string): string | undefined =>
  name.trim().length > NAME_MAX ? `Enter a name of ${NAME_MAX} characters or fewer` : undefined;

const nameProblem = (name: string): string | undefined => {
  const typed = name.trim();
  if (typed === '') return "Enter the client's name";
  if (!/[\p{L}\p{N}]/u.test(typed)) return 'Enter a name with at least one letter or number.';
  return nameTooLong(typed);
};

export const withNameTooLong = (errors: IntakeErrors, v: IntakeValues): IntakeErrors => {
  const name = nameTooLong(v.name);
  return name === undefined ? errors : { ...errors, name };
};

const MEASURED: readonly string[] = [
  'height',
  'weight',
  'targetWeight',
  ...INTAKE_MEASURES.map(([key]) => key),
];

export const withoutMeasured = (errors: IntakeErrors): IntakeErrors =>
  Object.fromEntries(Object.entries(errors).filter(([id]) => !MEASURED.includes(id)));

const heightProblem = (v: IntakeValues, prefs: UnitPrefs): string | undefined => {
  const { bad } = checkedIntakeHeight(v, prefs);
  if (bad.length === 0) return undefined;
  if (bad.length === 1 && bad[0] === 'inches') return INCHES_SENTENCE;
  const { from, to } = HEIGHT_ENDS[prefs.height];
  return `Enter a height between ${from} and ${to}`;
};

export const validateIntakeStep = (
  step: IntakeStep,
  v: IntakeValues,
  prefs: UnitPrefs,
  defaultCountry: string,
  today: Date | null,
): IntakeErrors => {
  const e: IntakeErrors = {};
  if (step === 1) {
    const name = nameProblem(v.name);
    if (name !== undefined) e.name = name;
    if (v.sex === null) e.sex = 'Choose a sex';
    if (v.dob.trim() === '') e.dob = 'Enter a date of birth';
    if (v.phone.trim() === '') e.phone = 'Enter a WhatsApp number';
    else if (resolvePhoneE164(v.phone, defaultCountry) === null)
      e.phone = 'Enter a valid phone number';
    if (v.email.trim() !== '' && !isEmail(v.email)) e.email = 'Enter a valid email';
  }
  if (step === 2) {
    const height = heightProblem(v, prefs);
    if (height !== undefined) e.height = height;
    const kg = intakeWeightKg(v, prefs);
    if (kg === null || kg < 20 || kg > 400) {
      const b = weightBounds(prefs.weight);
      e.weight = `Enter a weight between ${b.lo} and ${b.hi} ${prefs.weight}`;
    }
    for (const [key] of INTAKE_MEASURES) {
      if (v[key].trim() !== '' && intakeMeasureCm(v, key, prefs) === null) {
        e[key] = 'Enter a valid number';
      }
    }
    if (v.activity === null) e.activity = 'Choose an activity level';
  }
  if (step === 3) {
    if (v.goal === null) e.goal = 'Choose a goal';
    const kg = intakeTargetKg(v, prefs);
    if (kg === null || kg < 20 || kg > 400) e.targetWeight = 'Enter a target weight';
    else if (today !== null) {
      const low = lowTargetProblem(kg, intakeTargetFloors(v, prefs, today), prefs.weight);
      if (low !== undefined) e.targetWeight = low;
    }
  }
  return e;
};
