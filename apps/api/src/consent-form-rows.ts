import type { IntakeDetails, IntakeMeasurement } from '@gymos/core';
import { formatRestrictionLabel, type RestrictionType } from '@gymos/core/nutrition';

type Row = readonly [label: string, value: string];
export type ConsentFormSection = { title: string; rows: Row[] };

const NOT_GIVEN = 'Not given';
const NONE_RECORDED = 'None recorded';
const NOT_RECORDED = 'Not recorded';

const GOAL: Record<NonNullable<IntakeDetails['goal']>['preset'], string> = {
  LOSE: 'Lose weight',
  GAIN: 'Gain weight',
  MAINTAIN: 'Maintain',
  RECOMP: 'Recomposition',
};
const PACE: Record<NonNullable<IntakeDetails['goal']>['rate'], string> = {
  CONSERVATIVE: 'Conservative',
  STANDARD: 'Standard',
  AGGRESSIVE: 'Aggressive',
};
const ACTIVITY = new Map([
  [1.2, 'Sedentary'],
  [1.375, 'Light'],
  [1.55, 'Moderate'],
  [1.725, 'Very'],
  [1.9, 'Athlete'],
]);
const MEASUREMENT: Record<IntakeMeasurement, string> = {
  waistCm: 'Waist',
  hipCm: 'Hip',
  chestCm: 'Chest',
  armCm: 'Arm',
  armLeftCm: 'Arm, left',
  armRightCm: 'Arm, right',
  thighCm: 'Thigh',
  thighLeftCm: 'Thigh, left',
  thighRightCm: 'Thigh, right',
};
const ALLERGY: Partial<Record<RestrictionType, string>> = {
  ALLERGY_SEVERE: 'severe',
  ALLERGY_MILD: 'mild',
  INTOLERANCE: 'intolerance',
};

const month = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });
const day = (isoDate: string): string => {
  const date = new Date(isoDate);
  return `${date.getUTCDate()} ${month.format(date)} ${date.getUTCFullYear()}`;
};
const text = (value: string | null): string =>
  value === null || value.trim() === '' ? NOT_GIVEN : value;
const list = (values: string[]): string =>
  values.length === 0 ? NONE_RECORDED : values.join(', ');
const cm = (value: number): string => `${value} cm`;
const kg = (value: number): string => `${value} kg`;

const bodyRows = (d: IntakeDetails): Row[] => [
  ['Height', d.heightCm === null ? NOT_GIVEN : cm(d.heightCm)],
  ['Weight', d.weightKg === null ? NOT_GIVEN : kg(d.weightKg)],
  ...Object.entries(MEASUREMENT).flatMap(([key, label]): Row[] => {
    const value = d.measurements[key as IntakeMeasurement];
    return value === undefined ? [] : [[label, cm(value)]];
  }),
  [
    'Activity level',
    d.activityLevel === null
      ? NOT_GIVEN
      : (ACTIVITY.get(d.activityLevel) ?? String(d.activityLevel)),
  ],
];

const goalRows = (goal: IntakeDetails['goal']): Row[] =>
  goal === null
    ? [['Goal', 'Not set']]
    : [
        ['Goal', GOAL[goal.preset]],
        ['Pace', PACE[goal.rate]],
        ['Start weight', kg(goal.startWeightKg)],
        ['Target weight', goal.targetWeightKg === null ? 'Not set' : kg(goal.targetWeightKg)],
      ];

const clearance = (required: boolean | undefined): string => {
  if (required === undefined) return NOT_RECORDED;
  return required ? 'Required' : 'Not required';
};

const pregnancy = (flags: IntakeDetails['medicalFlags']): string => {
  if (flags === null) return NOT_RECORDED;
  return flags.pregnant === true ? 'Yes' : 'No';
};

const healthRows = ({ medicalFlags: flags, sex, restrictions }: IntakeDetails): Row[] => {
  const allergies = restrictions.flatMap(({ type, code }) => {
    const kind = ALLERGY[type];
    return kind === undefined ? [] : [`${formatRestrictionLabel(code)} (${kind})`];
  });
  return [
    ['Conditions', list(flags?.conditions ?? [])],
    ['Physician clearance', clearance(flags?.physicianClearanceRequired)],
    ...(sex === 'F' ? [['Pregnant', pregnancy(flags)] as const] : []),
    ['Allergies', list(allergies)],
  ];
};

export const consentFormSections = (d: IntakeDetails): ConsentFormSection[] => [
  {
    title: 'Client',
    rows: [
      ['Full name', d.name],
      ['Date of birth', d.dob === null ? NOT_GIVEN : day(d.dob)],
      ['Gender', d.sex === 'M' ? 'Male' : 'Female'],
      ['Phone', text(d.phone)],
      ['Email', text(d.email)],
    ],
  },
  { title: 'Body', rows: bodyRows(d) },
  { title: 'Goal', rows: goalRows(d.goal) },
  { title: 'Health declaration', rows: healthRows(d) },
];
