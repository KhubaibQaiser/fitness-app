import { ApiError, type OnboardClientInput } from '@gymos/contracts';
import type { UnitPrefs } from '@gymos/core/units';
import { lostSaveCause } from '../../api/lost-save';
import { buildOnboardPayload } from '../client-onboarding/onboarding-payload';
import { INITIAL_DRAFT } from '../client-onboarding/onboarding-types';
import { validateIntakeStep, type IntakeErrors, type IntakeFieldId } from './intake-validate';
import { INTAKE_MEASURES, intakeCalled, type IntakeStep, type IntakeValues } from './intake-values';

export type IntakeSigned = { signaturePngBase64: string; signedAt: string };

export const intakeToCreate = (
  v: IntakeValues,
  prefs: UnitPrefs,
  defaultCountry: string,
  { signaturePngBase64, signedAt }: IntakeSigned,
  draftId: string,
): OnboardClientInput => {
  const { sex, activity, goal, rate, weight, targetWeight, conditions, clearance, ...same } = v;
  if (sex === null || activity === null || goal === null)
    throw new Error('Intake create: a required choice is missing');
  const payload = buildOnboardPayload(
    {
      ...INITIAL_DRAFT,
      ...same,
      sex,
      activityLevel: activity,
      weightKg: weight,
      goalPreset: goal,
      goalRate: rate,
      targetWeightKg: targetWeight,
      medicalConditions: conditions,
      physicianClearanceRequired: clearance,
      signaturePngBase64,
    },
    { ...prefs, height: v.heightUnit },
    defaultCountry,
    signedAt,
  );
  if (payload === null) throw new Error('Intake create: a required answer is missing');
  return { ...payload, draftId };
};

type FieldInfo = { step: IntakeStep; label: string; pointer: string; isNumber?: boolean };

const measure = ([key, label]: (typeof INTAKE_MEASURES)[number]) =>
  [key, { step: 2, label, pointer: `/vitals/${key}`, isNumber: true }] as const;

const FIELDS: readonly (readonly [IntakeFieldId, FieldInfo])[] = [
  ['name', { step: 1, label: 'Full name', pointer: '/client/name' }],
  ['sex', { step: 1, label: 'Sex', pointer: '/client/sex' }],
  ['dob', { step: 1, label: 'Date of birth', pointer: '/client/dob' }],
  ['phone', { step: 1, label: 'WhatsApp number', pointer: '/client/phone', isNumber: true }],
  ['email', { step: 1, label: 'Email', pointer: '/client/email' }],
  ['height', { step: 2, label: 'Height', pointer: '/client/heightCm', isNumber: true }],
  ['weight', { step: 2, label: 'Weight', pointer: '/vitals/weightKg', isNumber: true }],
  ...INTAKE_MEASURES.map(measure),
  ['activity', { step: 2, label: 'Activity', pointer: '/client/activityLevel' }],
  ['goal', { step: 3, label: 'Goal', pointer: '/goal/preset' }],
  [
    'targetWeight',
    { step: 3, label: 'Target weight', pointer: '/goal/targetWeightKg', isNumber: true },
  ],
  ['conditions', { step: 3, label: 'Medical conditions', pointer: '/client/medicalFlags' }],
  ['dietary', { step: 4, label: 'Diet', pointer: '/dietary' }],
  ['signature', { step: 5, label: 'Signature', pointer: '/client/intake' }],
];

const ALSO: Partial<Record<string, IntakeFieldId>> = {
  '/goal/startWeightKg': 'weight',
  '/goal/rate': 'goal',
  '/goal/targetKcal': 'goal',
};

const fieldAt = (pointer: string): IntakeFieldId | undefined => {
  const path = pointer.replace(/^#(\/data)?/, '');
  const found = FIELDS.find(([, f]) => path === f.pointer || path.startsWith(`${f.pointer}/`));
  return found?.[0] ?? ALSO[path];
};

export const intakeProblems = (
  v: IntakeValues,
  prefs: UnitPrefs,
  defaultCountry: string,
  today: Date | null,
): IntakeErrors => ({
  ...validateIntakeStep(1, v, prefs, defaultCountry, today),
  ...validateIntakeStep(2, v, prefs, defaultCountry, today),
  ...validateIntakeStep(3, v, prefs, defaultCountry, today),
});

export const NUMBER_REFUSED = 'This number was not accepted. Check it and try again.';

export const refusedFields = (error: unknown, refusal: string | null): IntakeErrors | null => {
  if (!(error instanceof ApiError) || error.status !== 422) return null;
  if (error.code === 'NUTRITION_REFUSAL')
    return { goal: refusal ?? 'This answer was not accepted. Check it and try again.' };
  if (error.code === 'TARGET_WEIGHT_TOO_LOW') return { targetWeight: `${error.title}.` };
  if (error.errors === undefined || error.errors.length === 0) return null;
  const refused: IntakeErrors = {};
  for (const { pointer } of error.errors) {
    const id = fieldAt(pointer);
    if (id === undefined) continue;
    const isNumber = FIELDS.some(([f, info]) => f === id && info.isNumber === true);
    refused[id] = isNumber
      ? NUMBER_REFUSED
      : 'This answer was not accepted. Check it and try again.';
  }
  return Object.keys(refused).length === 0 ? null : refused;
};

export type IntakeSummary = {
  step: IntakeStep;
  first: IntakeFieldId;
  title: string;
  lines: string[];
};

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

export const summarise = (errors: IntakeErrors): IntakeSummary | null => {
  const failing = FIELDS.flatMap(([id, info]) => {
    const said = errors[id];
    return said === undefined ? [] : [{ id, ...info, said: said.split('. ')[0] ?? said }];
  });
  const [first] = failing;
  if (first === undefined) return null;
  const isAllHere = failing.every((f) => f.step === first.step);
  const count = failing.length === 1 ? '1 problem' : `${failing.length} problems`;
  return {
    step: first.step,
    first: first.id,
    title: `The client wasn't created: ${count}${isAllHere ? ' here' : ''}`,
    lines: failing.map((f) => `${f.label}: ${lowerFirst(f.said).replace(/\.$/, '')}.`),
  };
};

export const rowLine = (
  errors: IntakeErrors,
  fields: readonly (readonly [IntakeFieldId, string])[],
): string | undefined => {
  const named = new Map<string, string[]>();
  for (const [id, label] of fields) {
    const said = errors[id];
    if (said !== undefined) named.set(said, [...(named.get(said) ?? []), label]);
  }
  if (named.size === 0) return undefined;
  const lines = [...named].map(([said, [first = '', ...rest]]) => {
    const last = rest.pop();
    const labels = [first, ...rest.map(lowerFirst)].join(', ');
    const all = last === undefined ? labels : `${labels} and ${lowerFirst(last)}`;
    return `${all}: ${lowerFirst(said).replace(/\.$/, '')}.`;
  });
  return lines.join(' ');
};

export type IntakeCreateFailure = { title: string; line: string };
export type IntakeUnsure = { name: string; cause: string };

const NOT_CREATED = "The client wasn't created.";
const STILL_HERE = 'Everything you entered is still here.';

export const createFailure = (error: unknown, unsure: IntakeUnsure | null): IntakeCreateFailure => {
  if (error instanceof ApiError && error.code === 'DRAFT_TOO_LARGE')
    return unsure === null
      ? { title: NOT_CREATED, line: error.title }
      : {
          title: unsure.cause,
          line: `${intakeCalled(unsure.name)} may already be added. ${error.title}`,
        };
  if (unsure !== null)
    return {
      title: lostSaveCause(error) ?? unsure.cause,
      line: `${intakeCalled(unsure.name)} may already be added. Press Try again to check. ${STILL_HERE}`,
    };
  return { title: NOT_CREATED, line: `Something went wrong. ${STILL_HERE}` };
};
