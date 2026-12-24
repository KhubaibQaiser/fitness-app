import { describe, expect, it } from 'vitest';
import type { UnitPrefs } from '@gymos/core/units';
import { intakeFromDraft, intakeToDraft } from './intake-draft-data';
import { blankIntake, type IntakeValues } from './intake-values';

const TODAY = new Date('2026-12-20T09:00:00Z');
const METRIC: UnitPrefs = { weight: 'kg', height: 'cm', length: 'cm' };
const IMPERIAL: UnitPrefs = { weight: 'lb', height: 'ft_in', length: 'in' };

const full: IntakeValues = {
  ...blankIntake('cm'),
  name: 'Sara Ahmed',
  sex: 'F',
  dob: '1994-03-12',
  phone: '0300 5550142',
  email: 'sara@example.com',
  heightCm: '165',
  weight: '78.25',
  waistCm: '91',
  thighRightCm: '55.5',
  activity: '1.375',
  goal: 'LOSE',
  rate: 'AGGRESSIVE',
  targetWeight: '68',
  targetKcal: 1500,
  conditions: 'hypertension, asthma',
  clearance: true,
  pregnant: true,
  dietary: [
    { type: 'ALLERGY_SEVERE', code: 'allergen:peanut' },
    { type: 'PREFERRED', code: 'preferred:f1', note: 'Daal masoor' },
  ],
};

describe('an intake as a draft (design 10.1)', () => {
  it('holds the fields in metric, under the names of the create', () => {
    expect(intakeToDraft(full, METRIC)).toEqual({
      client: {
        name: 'Sara Ahmed',
        sex: 'F',
        dob: '1994-03-12',
        phone: '0300 5550142',
        email: 'sara@example.com',
        heightCm: 165,
        activityLevel: 1.375,
        medicalFlags: {
          conditions: ['hypertension', 'asthma'],
          physicianClearanceRequired: true,
          pregnant: true,
        },
        intake: { heightDisplayUnit: 'cm' },
      },
      vitals: { weightKg: 78.25, waistCm: 91, thighRightCm: 55.5 },
      goal: { preset: 'LOSE', rate: 'AGGRESSIVE', targetWeightKg: 68, targetKcal: 1500 },
      dietary: full.dietary,
    });
  });

  it('leaves out what was not entered, and never invents a choice', () => {
    expect(intakeToDraft(blankIntake('cm'), METRIC)).toEqual({
      client: { intake: { heightDisplayUnit: 'cm' } },
    });
    expect(intakeFromDraft({}, METRIC, TODAY)).toEqual(blankIntake('cm'));
  });

  it('records "not pregnant" for a female client, and nothing for a male one', () => {
    const flags = (sex: 'F' | 'M') =>
      intakeToDraft({ ...blankIntake('cm'), sex }, METRIC).client?.medicalFlags;
    expect(flags('F')).toEqual({ pregnant: false });
    expect(flags('M')).toBeUndefined();
  });

  it.each(['2026-02-30', '12/3/1994', 'soon', '2031-03-12', '1850-03-12'])(
    'reads a stored date of birth the calendar cannot show ("%s") as not given',
    (dob) => {
      expect(intakeFromDraft({ client: { name: 'Sara Ahmed', dob } }, METRIC, TODAY)).toEqual({
        ...blankIntake('cm'),
        name: 'Sara Ahmed',
      });
    },
  );

  it.each(['2026-12-20', '1906-12-20'])('keeps a date of birth at the edge: %s', (dob) => {
    expect(intakeFromDraft({ client: { dob } }, METRIC, TODAY).dob).toBe(dob);
  });

  it('comes back as it was entered, metric and imperial', () => {
    expect(intakeFromDraft(intakeToDraft(full, METRIC), METRIC, TODAY)).toEqual(full);
    const pounds: IntakeValues = {
      ...full,
      heightUnit: 'ft_in',
      heightCm: '',
      heightFt: '5',
      heightIn: '5',
      weight: '172.4',
      targetWeight: '150',
      waistCm: '35.8',
      thighRightCm: '22',
    };
    expect(intakeFromDraft(intakeToDraft(pounds, IMPERIAL), IMPERIAL, TODAY)).toEqual(pounds);
  });

  it('brings every half inch from 3 ft 4 in to 10 ft back, never as 12 in', () => {
    for (let half = 80; half <= 240; half += 1) {
      const ft = Math.floor(half / 24);
      const v = {
        ...blankIntake('ft_in'),
        heightFt: String(ft),
        heightIn: String((half - ft * 24) / 2),
      };
      const back = intakeFromDraft(intakeToDraft(v, IMPERIAL), IMPERIAL, TODAY);
      expect([back.heightFt, back.heightIn]).toEqual([v.heightFt, v.heightIn]);
    }
  });
});
