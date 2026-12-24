import { describe, expect, it } from 'vitest';
import type { UnitPrefs } from '@gymos/core/units';
import { buildIntakeCalc } from './intake-preview';
import { buildReview } from './intake-review';
import { blankIntake, type IntakeValues } from './intake-values';

const TODAY = new Date('2026-12-20T09:00:00Z');
const NB = ' ';
const METRIC: UnitPrefs = { weight: 'kg', height: 'cm', length: 'cm' };
const IMPERIAL: UnitPrefs = { weight: 'lb', height: 'ft_in', length: 'in' };

const sara: IntakeValues = {
  ...blankIntake('cm'),
  name: 'Sara Ahmed',
  sex: 'F',
  dob: '1994-03-12',
  phone: '0300 5550142',
  heightCm: '165',
  weight: '78',
  activity: '1.375',
  goal: 'LOSE',
  targetWeight: '68',
  waistCm: '91',
  dietary: [
    { type: 'RELIGIOUS', code: 'religious:halal' },
    { type: 'ALLERGY_SEVERE', code: 'allergen:peanut' },
    { type: 'PREFERRED', code: 'preferred:f1', note: 'Daal masoor' },
  ],
};

const rows = (v: IntakeValues, prefs: UnitPrefs) =>
  buildReview(v, buildIntakeCalc(v, prefs, undefined, TODAY), prefs, TODAY).map((w) =>
    w.rows.map((r) => `${r.name}: ${r.value}`),
  );

describe('the review (design 5.12)', () => {
  it("summarises the demo client in the coach's units", () => {
    expect(rows(sara, METRIC)).toEqual([
      [
        'Name: Sara Ahmed',
        'Sex: Female',
        'Date of birth: 12 Mar 1994 · 32 yr',
        'WhatsApp: 0300 5550142',
      ],
      [`Height: 165${NB}cm`, `Weight: 78${NB}kg`, 'Activity: Light', `Waist: 91${NB}cm`],
      [
        'Goal: Lose fat',
        `Target weight: 68${NB}kg`,
        `Pace: Standard · 0.37${NB}kg a week`,
        'Pregnant: No',
      ],
      ['Severe allergies: Peanut', 'Lifestyle: Halal', 'Preferred foods: Daal masoor'],
    ]);
  });

  it('shows the pregnancy answer for a female client only, before the signature', () => {
    expect(rows(sara, METRIC)[2]).toContain('Pregnant: No');
    expect(rows({ ...sara, pregnant: true }, METRIC)[2]).toContain('Pregnant: Yes');
    expect(
      rows({ ...sara, sex: 'M' }, METRIC)
        .flat()
        .join(),
    ).not.toContain('Pregnant');
  });

  it('says None for an empty diet and gives no pace for Maintain', () => {
    const r = rows({ ...sara, goal: 'MAINTAIN', dietary: [] }, METRIC);
    expect(r[2]).toEqual(['Goal: Maintain', `Target weight: 68${NB}kg`, 'Pregnant: No']);
    expect(r[3]).toEqual(['Severe allergies: None', 'Lifestyle: None', 'Preferred foods: None']);
  });

  it('prints feet and inches, pounds and inches for an imperial coach (5.21)', () => {
    const v = {
      ...sara,
      heightUnit: 'ft_in' as const,
      heightFt: '5',
      heightIn: '5',
      weight: '172',
      targetWeight: '150',
      waistCm: '35.8',
    };
    const r = rows(v, IMPERIAL);
    expect(r[1]?.slice(0, 2)).toEqual([`Height: 5${NB}ft 5${NB}in`, `Weight: 172${NB}lb`]);
    expect(r[1]?.[3]).toBe(`Waist: 35.8${NB}in`);
  });

  it('gives no age for a date of birth in the last year, and the working no figure (#595)', () => {
    const v = { ...sara, dob: '2026-09-01' };
    expect(rows(v, METRIC)[0]?.[2]).toBe('Date of birth: 1 Sep 2026');
    expect(buildIntakeCalc(v, METRIC, undefined, TODAY)).toBeNull();
    expect(buildIntakeCalc({ ...sara, dob: '2026-12-20' }, METRIC, undefined, TODAY)).toBeNull();
    expect(
      buildIntakeCalc({ ...sara, dob: '2011-06-01' }, METRIC, undefined, TODAY)?.preview.ageYears,
    ).toBe(15);
  });
});
