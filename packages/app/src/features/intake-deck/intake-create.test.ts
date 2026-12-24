import { describe, expect, it } from 'vitest';
import { ApiError, type Restriction } from '@gymos/contracts';
import type { UnitPrefs } from '@gymos/core/units';
import { buildOnboardPayload } from '../client-onboarding/onboarding-payload';
import { INITIAL_DRAFT, type OnboardingDraft } from '../client-onboarding/onboarding-types';
import {
  createFailure,
  intakeProblems,
  intakeToCreate,
  refusedFields,
  rowLine,
  summarise,
} from './intake-create';
import { intakeFromDraft, intakeToDraft } from './intake-draft-data';
import { blankIntake, INTAKE_MEASURES, type IntakeValues } from './intake-values';

const METRIC: UnitPrefs = { weight: 'kg', height: 'cm', length: 'cm' };
const IMPERIAL: UnitPrefs = { weight: 'lb', height: 'ft_in', length: 'in' };
const SIGNED = { signaturePngBase64: 'cG5n'.repeat(12), signedAt: '2026-12-23T09:00:00.000Z' };

const PEANUT: Restriction = { type: 'ALLERGY_SEVERE', code: 'allergen:peanut' };
const LENTILS: Restriction = { type: 'PREFERRED', code: 'preferred:f1', note: 'Daal masoor' };

const intake: IntakeValues = {
  ...blankIntake(),
  name: ' Test Client ',
  sex: 'F',
  dob: '1994-03-12',
  phone: '0300 5550142',
  heightCm: '165',
  weight: '78',
  activity: '1.375',
  goal: 'LOSE',
  targetWeight: '68',
};
const shipped: OnboardingDraft = {
  ...INITIAL_DRAFT,
  name: ' Test Client ',
  sex: 'F',
  dob: '1994-03-12',
  phone: '0300 5550142',
  heightCm: '165',
  weightKg: '78',
  activityLevel: '1.375',
  goalPreset: 'LOSE',
  targetWeightKg: '68',
  signaturePngBase64: SIGNED.signaturePngBase64,
};

const CASES: [string, UnitPrefs, Partial<IntakeValues>, Partial<OnboardingDraft>][] = [
  ['lose fat, no optional field', METRIC, {}, {}],
  [
    'gain, aggressive, with an email',
    METRIC,
    { goal: 'GAIN', rate: 'AGGRESSIVE', targetWeight: '82', email: ' a@example.com ' },
    { goalPreset: 'GAIN', goalRate: 'AGGRESSIVE', targetWeightKg: '82', email: ' a@example.com ' },
  ],
  [
    'maintain, a man',
    METRIC,
    { goal: 'MAINTAIN', targetWeight: '78', sex: 'M' },
    { goalPreset: 'MAINTAIN', targetWeightKg: '78', sex: 'M' },
  ],
  [
    'recomp, gentle, calories set by hand',
    METRIC,
    { goal: 'RECOMP', rate: 'CONSERVATIVE', targetKcal: 1820 },
    { goalPreset: 'RECOMP', goalRate: 'CONSERVATIVE', targetKcal: 1820 },
  ],
  [
    'pounds, feet and inches',
    IMPERIAL,
    {
      heightCm: '',
      heightFt: '5',
      heightIn: '5',
      weight: '172',
      targetWeight: '150',
      waistCm: '36',
      thighRightCm: '22.5',
    },
    {
      heightCm: '',
      heightFt: '5',
      heightIn: '5',
      weightKg: '172',
      targetWeightKg: '150',
      waistCm: '36',
      thighRightCm: '22.5',
    },
  ],
  [
    'an allergy and a preferred food',
    METRIC,
    { dietary: [PEANUT, LENTILS] },
    { dietary: [PEANUT, LENTILS] },
  ],
  [
    'medical conditions and clearance',
    METRIC,
    { conditions: 'asthma, hypertension\nmigraine', clearance: true },
    { medicalConditions: 'asthma, hypertension\nmigraine', physicianClearanceRequired: true },
  ],
  ['pregnancy', METRIC, { pregnant: true }, { pregnant: true }],
];

describe('what the intake creates (design 10.1)', () => {
  it.each(CASES)('sends what the shipped form sends: %s', (_name, prefs, mine, theirs) => {
    const sent = intakeToCreate({ ...intake, ...mine }, prefs, 'PK', SIGNED, 'd1');
    const today = buildOnboardPayload({ ...shipped, ...theirs }, prefs, 'PK', SIGNED.signedAt);
    expect(today).not.toBeNull();
    expect(sent).toEqual({ ...today, draftId: 'd1' });
  });

  it('is metric, signed, and names the draft it finishes', () => {
    expect(intakeToCreate({ ...intake, pregnant: true }, METRIC, 'PK', SIGNED, 'd1')).toEqual({
      client: {
        name: 'Test Client',
        sex: 'F',
        dob: '1994-03-12',
        phone: '+923005550142',
        heightCm: 165,
        activityLevel: 1.375,
        medicalFlags: { physicianClearanceRequired: false, pregnant: true },
        intake: { ...SIGNED, heightDisplayUnit: 'cm' },
      },
      vitals: { weightKg: 78 },
      goal: { preset: 'LOSE', rate: 'STANDARD', startWeightKg: 78, targetWeightKg: 68 },
      draftId: 'd1',
    });
  });

  it('sends "not pregnant" for a female client, and nothing for a male one', () => {
    const flags = (sex: 'F' | 'M') =>
      intakeToCreate({ ...intake, sex }, METRIC, 'PK', SIGNED, 'd1').client.medicalFlags;
    expect(flags('F')).toEqual({ physicianClearanceRequired: false, pregnant: false });
    expect(flags('M')).toEqual({ physicianClearanceRequired: false });
  });

  it("signs the height in the coach's unit", () => {
    const v: IntakeValues = {
      ...intake,
      heightCm: '',
      heightFt: '5',
      heightIn: '5',
    };
    const { client } = intakeToCreate(v, IMPERIAL, 'PK', SIGNED, 'd1');
    expect(client.intake.heightDisplayUnit).toBe('ft_in');
    expect(client.heightCm).toBe(165.1);
  });

  it.each(CASES)('sends the same after its draft is resumed: %s', (_name, prefs, mine) => {
    const typed = { ...intake, ...mine };
    const resumed = intakeFromDraft(
      intakeToDraft(typed, prefs),
      prefs,
      new Date('2026-12-20T09:00:00Z'),
    );
    const before = intakeToCreate(typed, prefs, 'PK', SIGNED, 'd1');
    const after = intakeToCreate(resumed, prefs, 'PK', SIGNED, 'd1');
    expect(after.goal.targetWeightKg).toBeCloseTo(before.goal.targetWeightKg ?? 0, 2);
    expect(after.vitals.weightKg).toBeCloseTo(before.vitals.weightKg, 2);
    expect(after.client).toEqual(before.client);
    expect(after.dietary).toEqual(before.dietary);
  });
});

describe('a client that was not created (design section 6)', () => {
  const SERVER_ERROR = 'Something went wrong on the server.';
  const refusal = (...pointers: string[]) =>
    new ApiError(
      422,
      'VALIDATION_FAILED',
      'x',
      undefined,
      undefined,
      undefined,
      pointers.map((pointer) => ({ pointer, detail: 'Too small' })),
    );

  it('names one refused field, as drawn', () => {
    const refused = refusedFields(refusal('#/client/phone'), null);
    expect(refused).toEqual({ phone: 'This number was not accepted. Check it and try again.' });
    expect(summarise(refused ?? {})).toEqual({
      step: 1,
      first: 'phone',
      title: "The client wasn't created: 1 problem here",
      lines: ['WhatsApp number: this number was not accepted.'],
    });
  });

  it('lists several and goes to the first one in the order of the steps', () => {
    const refused = refusedFields(refusal('#/vitals/waistCm', '#/client/name'), null);
    expect(summarise(refused ?? {})).toEqual({
      step: 1,
      first: 'name',
      title: "The client wasn't created: 2 problems",
      lines: ['Full name: this answer was not accepted.', 'Waist: this number was not accepted.'],
    });
  });

  it('reads a refusal of the draft it saves first', () => {
    expect(refusedFields(refusal('#/data/client/name'), null)).toHaveProperty('name');
  });

  it('sends a refused calculation to the goal, in the words of its banner', () => {
    const error = new ApiError(422, 'NUTRITION_REFUSAL', 'Onboarding could not complete');
    const refused = refusedFields(error, 'Target calories could not be computed');
    expect(refused).toEqual({ goal: 'Target calories could not be computed' });
    expect(summarise(refused ?? {})?.step).toBe(3);
  });

  it("gives the server's reason for a target weight that is too low", () => {
    const reason = 'The target weight is dangerously low for this height';
    const error = new ApiError(
      422,
      'TARGET_WEIGHT_TOO_LOW',
      reason,
      undefined,
      undefined,
      undefined,
      [{ pointer: '#/goal/targetWeightKg', detail: reason }],
    );
    const refused = refusedFields(error, null);
    expect(refused).toEqual({ targetWeight: `${reason}.` });
    expect(summarise(refused ?? {})).toMatchObject({
      step: 3,
      lines: ['Target weight: the target weight is dangerously low for this height.'],
    });
  });

  it('claims no field when it does not know one, or when the server failed', () => {
    expect(refusedFields(refusal('#/other'), null)).toBeNull();
    expect(refusedFields(new ApiError(500, 'INTERNAL', 'x'), null)).toBeNull();
    expect(refusedFields(new TypeError('Failed to fetch'), null)).toBeNull();
  });

  it('keeps the fields it knows beside one it does not, and opens Goal and Diet for theirs', () => {
    const refused = refusedFields(refusal('#/other', '#/dietary/3', '#/client/medicalFlags'), null);
    expect(Object.keys(refused ?? {}).sort()).toEqual(['conditions', 'dietary']);
    expect(summarise(refused ?? {})?.step).toBe(3);
    expect(summarise(refusedFields(refusal('#/dietary'), null) ?? {})?.step).toBe(4);
  });

  it('gives a row of narrow wells one line that names the bad ones (shared 9.37)', () => {
    const refused = refusedFields(refusal('#/vitals/waistCm', '#/vitals/armLeftCm'), null) ?? {};
    expect(rowLine(refused, INTAKE_MEASURES)).toBe(
      'Waist and left arm: this number was not accepted. Check it and try again.',
    );
    expect(rowLine({ ...refused, chestCm: 'Enter a valid number' }, INTAKE_MEASURES)).toBe(
      'Waist and left arm: this number was not accepted. Check it and try again. Chest: enter a valid number.',
    );
    expect(rowLine({ weight: 'x' }, INTAKE_MEASURES)).toBeUndefined();
  });

  it.each([
    ['a dropped connection', new TypeError('Failed to fetch'), "The server didn't answer."],
    ['no answer in time', new DOMException('x', 'TimeoutError'), "The server didn't answer."],
    ['a gateway error', new ApiError(502, 'UNKNOWN', 'x'), "The server didn't answer."],
    ['a gateway with no answer', new ApiError(504, 'UNKNOWN', 'x'), "The server didn't answer."],
    ["the server's own error", new ApiError(500, 'INTERNAL', 'x'), SERVER_ERROR],
    ['a server that is not available', new ApiError(503, 'UNKNOWN', 'x'), SERVER_ERROR],
    ['a try turned away after a lost one', new ApiError(429, 'X', 'x'), 'What the lost one said.'],
  ])('says the client may be added after %s, once a create was sent (O596)', (_, error, title) => {
    const unsure = { name: 'Sara Ahmed', cause: 'What the lost one said.' };
    expect(createFailure(error, unsure)).toEqual({
      title,
      line: 'Sara Ahmed may already be added. Press Try again to check. Everything you entered is still here.',
    });
    expect(createFailure(error, null)).toEqual({
      title: "The client wasn't created.",
      line: 'Something went wrong. Everything you entered is still here.',
    });
  });

  it('says the client may be added, then that the draft is too large, after a lost try', () => {
    const size = 'This draft is too large to save. Shorten the longest answers and try again.';
    const tooLarge = new ApiError(422, 'DRAFT_TOO_LARGE', size);
    expect(createFailure(tooLarge, { name: 'Sara Ahmed', cause: SERVER_ERROR })).toEqual({
      title: SERVER_ERROR,
      line: `Sara Ahmed may already be added. ${size}`,
    });
    expect(createFailure(tooLarge, null)).toEqual({
      title: "The client wasn't created.",
      line: size,
    });
  });

  it('finds what a step skipped by the step control left unanswered', () => {
    expect(intakeProblems(intake, METRIC, 'PK', new Date('2026-12-24T09:00:00Z'))).toEqual({});
    const found = intakeProblems(
      { ...intake, weight: '', goal: null },
      METRIC,
      'PK',
      new Date('2026-12-24T09:00:00Z'),
    );
    expect(summarise(found)).toEqual({
      step: 2,
      first: 'weight',
      title: "The client wasn't created: 2 problems",
      lines: ['Weight: enter a weight between 20 and 400 kg.', 'Goal: choose a goal.'],
    });
  });
});
