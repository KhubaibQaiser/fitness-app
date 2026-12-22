import { describe, expect, it } from 'vitest';
import type { UnitPrefs } from '@gymos/core/units';
import { intakeFromDraft, intakeToDraft } from './intake-draft-data';
import { blankIntake, type IntakeValues } from './intake-values';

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
    expect(intakeFromDraft({}, METRIC)).toEqual(blankIntake('cm'));
  });

  it('comes back as it was entered, metric and imperial', () => {
    expect(intakeFromDraft(intakeToDraft(full, METRIC), METRIC)).toEqual(full);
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
    expect(intakeFromDraft(intakeToDraft(pounds, IMPERIAL), IMPERIAL)).toEqual(pounds);
  });

  it('brings every half inch from 3 ft 4 in to 10 ft back, never as 12 in', () => {
    for (let half = 80; half <= 240; half += 1) {
      const ft = Math.floor(half / 24);
      const v = {
        ...blankIntake('ft_in'),
        heightFt: String(ft),
        heightIn: String((half - ft * 24) / 2),
      };
      const back = intakeFromDraft(intakeToDraft(v, IMPERIAL), IMPERIAL);
      expect([back.heightFt, back.heightIn]).toEqual([v.heightFt, v.heightIn]);
    }
  });
});
