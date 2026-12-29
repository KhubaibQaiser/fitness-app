import { describe, expect, it } from 'vitest';
import type { Vitals } from '@gymos/contracts';
import { bodyFatEstimateWords, latestWaistOf } from './body-fat-estimate';

const TODAY = '2026-12-23';
const client = {
  sex: 'F',
  dob: '1992-03-12',
  heightCm: 165,
  medicalFlags: null,
} as const;
const onFile = { cm: 86, day: '2026-10-31' };

describe('bodyFatEstimateWords', () => {
  it('reads the typed waist first', () => {
    expect(bodyFatEstimateWords(client, 90, onFile, TODAY)).toEqual({
      source: 'From height and this waist',
      value: 'about 39%',
      missing: false,
    });
  });

  it('falls back to the last waist on file, with its day', () => {
    expect(bodyFatEstimateWords(client, null, onFile, TODAY)).toEqual({
      source: 'From the waist of 31 Oct',
      value: 'about 38%',
      missing: false,
    });
  });

  it('asks for a waist when there is none', () => {
    expect(bodyFatEstimateWords(client, null, null, TODAY)).toEqual({
      source: 'From height and waist',
      value: 'Add a waist to see it',
      missing: true,
    });
  });

  it.each([
    ['under 20', { dob: '2006-12-24' }],
    ['with no date of birth', { dob: null }],
    ['in pregnancy', { medicalFlags: { pregnant: true } }],
    ['with no height', { heightCm: null }],
  ])('has no row %s, waist or not', (_, over) => {
    expect(bodyFatEstimateWords({ ...client, ...over }, 90, onFile, TODAY)).toBeNull();
    expect(bodyFatEstimateWords({ ...client, ...over }, null, null, TODAY)).toBeNull();
  });

  it('shows from the 20th birthday', () => {
    expect(bodyFatEstimateWords({ ...client, dob: '2006-12-23' }, 90, null, TODAY)?.value).toBe(
      'about 39%',
    );
  });
});

describe('latestWaistOf', () => {
  const row = (recordedOn: string, waistCm: number | null): Vitals => ({
    id: recordedOn,
    recordedOn,
    recordedAt: `${recordedOn}T09:00:00Z`,
    weightKg: null,
    bodyFatPct: null,
    muscleMassKg: null,
    chestCm: null,
    waistCm,
    hipCm: null,
    armCm: null,
    armLeftCm: null,
    armRightCm: null,
    thighCm: null,
    thighLeftCm: null,
    thighRightCm: null,
    restingHr: null,
    bpSystolic: null,
    bpDiastolic: null,
    notes: null,
  });

  it('is the newest reading that has a waist', () => {
    expect(
      latestWaistOf([row('2026-12-10', null), row('2026-10-31', 86), row('2026-09-01', 90)]),
    ).toEqual(onFile);
    expect(latestWaistOf([row('2026-12-10', null)])).toBeNull();
  });
});
