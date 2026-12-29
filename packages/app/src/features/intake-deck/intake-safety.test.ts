import { afterEach, describe, expect, it } from 'vitest';
import type { UnitPrefs } from '@gymos/core/units';
import { buildIntakeCalc } from './intake-preview';
import { buildSafety, isUnder16 } from './intake-safety';
import { blankIntake, type IntakeValues } from './intake-values';

const METRIC: UnitPrefs = { weight: 'kg', height: 'cm', length: 'cm' };
const TODAY = new Date('2026-12-20T09:00:00Z');
const sara = (over: Partial<IntakeValues> = {}): IntakeValues => ({
  ...blankIntake(),
  name: 'Sara Ahmed',
  sex: 'F',
  dob: '1994-03-12',
  heightCm: '165',
  weight: '78',
  activity: '1.375',
  goal: 'LOSE',
  targetWeight: '68',
  ...over,
});
const titles = (v: IntakeValues) =>
  buildSafety(v, buildIntakeCalc(v, METRIC, undefined, TODAY), TODAY, METRIC).map((s) => s.title);

const initialTz = process.env.TZ;
afterEach(() => {
  if (initialTz === undefined) delete process.env.TZ;
  else process.env.TZ = initialTz;
});

it("ends under 16 on the birthday of the device's calendar, not the UTC day (#610)", () => {
  process.env.TZ = 'Asia/Karachi';
  const afterMidnight = new Date('2026-12-20T20:00:00Z');
  expect(isUnder16('2010-12-21', afterMidnight)).toBe(false);
  expect(isUnder16('2010-12-22', afterMidnight)).toBe(true);
});

describe('the safety banners and lines (design 5.10)', () => {
  it('shows nothing for the demo client', () => {
    expect(titles(sara())).toEqual([]);
  });

  it('warns below the floor in words, never by colour alone', () => {
    const items = buildSafety(
      sara({ targetKcal: 1000 }),
      buildIntakeCalc(sara({ targetKcal: 1000 }), METRIC, undefined, TODAY),
      TODAY,
      METRIC,
    );
    expect(items[0]).toMatchObject({
      tone: 'flag',
      title: 'Below the 1,200 kcal minimum for this client',
      sentence: 'This may not be healthy. Review at check-in.',
    });
  });

  it('warns about a target in the underweight range, from BMI 16 up to 18.5 (O594, O599)', () => {
    const low = (targetWeight: string, over: Partial<IntakeValues> = {}, prefs = METRIC) => {
      const v = sara({ targetWeight, ...over });
      return buildSafety(v, buildIntakeCalc(v, prefs, undefined, TODAY), TODAY, prefs)
        .filter((s) => s.key === 'lowTarget')
        .map((s) => s.sentence.replaceAll('\u00a0', ' '));
    };
    const at = (weight: string) => [
      `Under ${weight} counts as underweight at this height. Use clinical judgment.`,
    ];
    expect(low('43.6')).toEqual(at('50.4 kg'));
    expect(low('50.3')).toEqual(at('50.4 kg'));
    expect(low('50.4')).toEqual([]);
    expect(low('43.5')).toEqual([]);
    expect(low('111', {}, { ...METRIC, weight: 'lb' })).toEqual(at('111.1 lb'));
    expect(low('111.1', {}, { ...METRIC, weight: 'lb' })).toEqual([]);
    expect(low('45', { goal: null, activity: null })).toEqual(at('50.4 kg'));
    expect(low('45', { heightCm: '' })).toEqual([]);
    expect(low('45', { dob: '' })).toEqual([]);
    expect(low('45', { dob: '2010-01-01' })).toEqual([]);
    expect(titles(sara({ targetWeight: '45' }))).toEqual([
      'Target weight is in the underweight range',
    ]);
  });

  it('shows the refusal first and hides the three goal warnings with it', () => {
    const v = sara({
      dob: '1950-01-01',
      heightCm: '150',
      weight: '170',
      activity: '1.2',
      goal: 'RECOMP',
      targetWeight: '60',
    });
    expect(titles(v)).toEqual(['Calories cannot support the minimum macros']);
  });

  it('says under 16, pregnancy and the medical gate, in that order', () => {
    const v = sara({
      dob: '2011-06-01',
      pregnant: true,
      clearance: true,
      conditions: 'asthma\nhypertension',
    });
    const items = buildSafety(v, buildIntakeCalc(v, METRIC, undefined, TODAY), TODAY, METRIC);
    expect(items.map((s) => s.title)).toEqual([
      'Under 16',
      'Pregnancy noted',
      'Physician clearance required',
    ]);
    expect(items[2]?.sentence).toBe(
      'asthma, hypertension. Use clinical judgment. GymOS is not medical advice.',
    );
    expect(titles(sara({ conditions: 'asthma' }))).toEqual(['Medical conditions noted']);
    expect(buildSafety(sara({ clearance: true }), null, TODAY, METRIC)[0]?.sentence).toBe(
      'Use clinical judgment. GymOS is not medical advice.',
    );
  });

  it('never notes a pregnancy for a male client', () => {
    expect(titles(sara({ sex: 'M', pregnant: true }))).toEqual([]);
  });

  it('counts a client under 16 from a real past date only (O447)', () => {
    expect(isUnder16('2011-06-01', TODAY)).toBe(true);
    expect(isUnder16('2010-12-20', TODAY)).toBe(false);
    expect(isUnder16('2010-12-21', TODAY)).toBe(true);
    expect(isUnder16('2026-09-01', TODAY)).toBe(true);
    expect(isUnder16('2026-12-21', TODAY)).toBe(false);
    expect(isUnder16('', TODAY)).toBe(false);
    expect(isUnder16(blankIntake().dob, TODAY)).toBe(false);
  });
});
