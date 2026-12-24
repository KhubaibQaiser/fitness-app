import { describe, expect, it } from 'vitest';
import { cmToIn } from '../units/convert';
import {
  bodyFatEstimatePct,
  canEstimateBodyFat,
  type BodyFatEstimateInput,
} from './body-fat-estimate';

const client = (over: Partial<BodyFatEstimateInput> = {}): BodyFatEstimateInput => ({
  sex: 'F',
  ageYears: 34,
  pregnant: false,
  heightCm: 165,
  waistCm: 86,
  ...over,
});

describe('bodyFatEstimatePct', () => {
  it.each([
    { sex: 'M', heightCm: 180, waistCm: 90, pct: 24 },
    { sex: 'F', heightCm: 180, waistCm: 90, pct: 36 },
    { sex: 'M', heightCm: 200, waistCm: 80, pct: 14 },
    { sex: 'F', heightCm: 200, waistCm: 80, pct: 26 },
    { sex: 'M', heightCm: 175, waistCm: 175, pct: 44 },
    { sex: 'F', heightCm: 160, waistCm: 100, pct: 44 },
  ] as const)(
    '$sex, $heightCm cm tall with a $waistCm cm waist is $pct%',
    ({ sex, heightCm, waistCm, pct }) => {
      expect(bodyFatEstimatePct(client({ sex, heightCm, waistCm }))).toBe(pct);
    },
  );

  it('rounds to a whole percent', () => {
    expect(bodyFatEstimatePct(client({ heightCm: 165, waistCm: 86 }))).toBe(38);
    expect(bodyFatEstimatePct(client({ sex: 'M', heightCm: 178, waistCm: 94 }))).toBe(26);
  });

  it('reads the same in inches, since only the ratio counts', () => {
    expect(bodyFatEstimatePct(client({ heightCm: cmToIn(165), waistCm: cmToIn(86) }))).toBe(38);
  });

  it('is null under 20 and with no known age', () => {
    expect(bodyFatEstimatePct(client({ ageYears: 19 }))).toBeNull();
    expect(bodyFatEstimatePct(client({ ageYears: null }))).toBeNull();
    expect(bodyFatEstimatePct(client({ ageYears: 20 }))).toBe(38);
  });

  it('is null in pregnancy', () => {
    expect(bodyFatEstimatePct(client({ pregnant: true }))).toBeNull();
  });

  it.each([
    { sex: null },
    { heightCm: null },
    { waistCm: null },
    { heightCm: 0 },
    { waistCm: 0 },
    { waistCm: Number.NaN },
    { heightCm: Number.POSITIVE_INFINITY },
  ])('is null for %o', (missing) => {
    expect(bodyFatEstimatePct(client(missing))).toBeNull();
  });

  it('is null when the formula gives no possible percentage', () => {
    expect(bodyFatEstimatePct(client({ sex: 'M', heightCm: 200, waistCm: 60 }))).toBeNull();
  });
});

describe('canEstimateBodyFat', () => {
  it('asks for everything but the waist', () => {
    expect(canEstimateBodyFat(client({ waistCm: null }))).toBe(true);
    expect(canEstimateBodyFat(client({ ageYears: 19 }))).toBe(false);
    expect(canEstimateBodyFat(client({ ageYears: null }))).toBe(false);
    expect(canEstimateBodyFat(client({ pregnant: true }))).toBe(false);
    expect(canEstimateBodyFat(client({ sex: null }))).toBe(false);
    expect(canEstimateBodyFat(client({ heightCm: null }))).toBe(false);
  });
});
