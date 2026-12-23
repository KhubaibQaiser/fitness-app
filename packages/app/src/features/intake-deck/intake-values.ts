import type { Restriction } from '@gymos/contracts';
import type { GoalPreset, GoalRate } from '@gymos/core/nutrition';
import type { HeightUnit } from '@gymos/core/units';
import type { ActivityLevelValue } from '../../lib/activity-levels';

/** The seven measurement fields of step 2 (design 4), in order, with their words. */
export const INTAKE_MEASURES = [
  ['waistCm', 'Waist'],
  ['chestCm', 'Chest'],
  ['hipCm', 'Hip'],
  ['armLeftCm', 'Left arm'],
  ['armRightCm', 'Right arm'],
  ['thighLeftCm', 'Left thigh'],
  ['thighRightCm', 'Right thigh'],
] as const;

export type IntakeMeasureKey = (typeof INTAKE_MEASURES)[number][0];

/**
 * What the coach has entered (design 4, 10.1). Numbers stay as typed, in the units shown: height in the client's
 * height unit, weight and measurements in the coach's. Sex, activity and goal start with nothing chosen (rule 3).
 */
export type IntakeValues = {
  name: string;
  sex: 'F' | 'M' | null;
  dob: string;
  phone: string;
  email: string;
  heightUnit: HeightUnit;
  heightCm: string;
  heightFt: string;
  heightIn: string;
  weight: string;
  activity: ActivityLevelValue | null;
  goal: GoalPreset | null;
  rate: GoalRate;
  targetWeight: string;
  targetKcal: number | null;
  conditions: string;
  clearance: boolean;
  pregnant: boolean;
  dietary: Restriction[];
} & Record<IntakeMeasureKey, string>;

/** A new intake: nothing entered, nothing chosen; the height unit is the coach's and the pace Standard (5.6). */
export const blankIntake = (heightUnit: HeightUnit): IntakeValues => ({
  name: '',
  sex: null,
  dob: '',
  phone: '',
  email: '',
  heightUnit,
  heightCm: '',
  heightFt: '',
  heightIn: '',
  weight: '',
  waistCm: '',
  chestCm: '',
  hipCm: '',
  armLeftCm: '',
  armRightCm: '',
  thighLeftCm: '',
  thighRightCm: '',
  activity: null,
  goal: null,
  rate: 'STANDARD',
  targetWeight: '',
  targetKcal: null,
  conditions: '',
  clearance: false,
  pregnant: false,
  dietary: [],
});

export const isIntakeEntered = (values: IntakeValues): boolean =>
  JSON.stringify(values) !== JSON.stringify(blankIntake(values.heightUnit));

/** The five steps (rule 1): their full names, and the step control's short words (5.3). */
export const INTAKE_STEPS = [
  { name: 'Client', short: 'Client' },
  { name: 'Body and activity', short: 'Body' },
  { name: 'Goal and safety', short: 'Goal' },
  { name: 'Diet', short: 'Diet' },
  { name: 'Review and sign', short: 'Review' },
] as const;

export type IntakeStep = 1 | 2 | 3 | 4 | 5;

const STEP_NUMBERS = [1, 2, 3, 4, 5] as const satisfies readonly IntakeStep[];

/** A saved draft's step as one of the five; the server keeps it within them. */
export const intakeStepOf = (n: number): IntakeStep => {
  const step = STEP_NUMBERS.find((s) => s === n);
  if (step === undefined) throw new Error(`Not an intake step: ${n}`);
  return step;
};

const NAMES: Record<IntakeStep, string> = {
  1: 'Client',
  2: 'Body and activity',
  3: 'Goal and safety',
  4: 'Diet',
  5: 'Review and sign',
};

export const intakeStepName = (step: IntakeStep): string => NAMES[step];

export const intakeCalled = (name: string): string => name.trim() || 'This intake';

export const INTAKE_DRAFT_GONE =
  'This draft is no longer here. It was discarded, or it is more than 30 days old.';
export const INTAKE_WARNING_MS = 8_000;
export const intakeMayBeAdded = (name: string) =>
  `${intakeCalled(name)} may already be added. Check Clients before you start again.`;
