import type { RestrictionType } from '../nutrition/restrictions';
import type { GoalPreset, GoalRate, Sex } from '../nutrition/types';

export const INTAKE_CONSENT_TEXT =
  'The signature confirms the intake details and acknowledges that targets are estimates reviewed at every check-in.';

/** Required e-sign payload collected during onboarding. */
export type SignedClientIntake = {
  signaturePngBase64: string;
  signedAt: string;
  heightDisplayUnit?: 'cm' | 'ft_in' | undefined;
};

export const INTAKE_MEASUREMENTS = [
  'waistCm',
  'hipCm',
  'chestCm',
  'armCm',
  'armLeftCm',
  'armRightCm',
  'thighCm',
  'thighLeftCm',
  'thighRightCm',
] as const;
export type IntakeMeasurement = (typeof INTAKE_MEASUREMENTS)[number];

export type IntakeDetails = {
  studio: string;
  name: string;
  sex: Sex;
  dob: string | null;
  phone: string | null;
  email: string | null;
  heightCm: number | null;
  activityLevel: number | null;
  medicalFlags: {
    pregnant?: boolean | undefined;
    conditions?: string[] | undefined;
    physicianClearanceRequired?: boolean | undefined;
  } | null;
  weightKg: number | null;
  measurements: Partial<Record<IntakeMeasurement, number>>;
  goal: {
    preset: GoalPreset;
    rate: GoalRate;
    startWeightKg: number;
    targetWeightKg: number | null;
  } | null;
  restrictions: { type: RestrictionType; code: string }[];
};

/** Like Partial, but compatible with exactOptionalPropertyTypes + Zod infer. */
type Soft<T> = {
  [K in keyof T]?: T[K] | undefined;
};

/** Persisted intake meta — may be incomplete until onboarding finishes. */
export type ClientIntake = Soft<
  SignedClientIntake & { consentText: string; details: IntakeDetails }
>;
