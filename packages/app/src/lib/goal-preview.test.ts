import { afterEach, describe, expect, it } from 'vitest';
import type { PublicConfig } from '@gymos/contracts';
import {
  ageYearsFromDob,
  buildGoalPreview,
  estimateGoalWeeks,
  formatGoalEta,
} from './goal-preview';

const legacyConfig = {
  nutrition: {
    weeklyDeltaKg: {
      LOSE: { CONSERVATIVE: -0.5, STANDARD: -1, AGGRESSIVE: -2 },
      GAIN: { CONSERVATIVE: 0.25, STANDARD: 0.5, AGGRESSIVE: 1 },
    },
  },
} as PublicConfig;

const previewOf = (input: Parameters<typeof buildGoalPreview>[0]) => {
  const preview = buildGoalPreview(input);
  if (preview === null) throw new Error('expected a preview for a body with a real age');
  return preview;
};

const initialTz = process.env.TZ;
afterEach(() => {
  if (initialTz === undefined) delete process.env.TZ;
  else process.env.TZ = initialTz;
});

describe('goal preview', () => {
  it("takes today from the device's calendar, not the UTC day (#610)", () => {
    process.env.TZ = 'Asia/Karachi';
    const afterMidnight = new Date('2026-08-14T20:00:00Z');
    expect(ageYearsFromDob('1996-08-15', afterMidnight)).toBe(30);
    const preview = previewOf({
      sex: 'F',
      dob: '1996-08-15',
      heightCm: 165,
      weightKg: 78,
      activity: 1.375,
      preset: 'LOSE',
      rate: 'STANDARD',
      startWeightKg: 78,
      targetWeightKg: 78,
      today: afterMidnight,
    });
    expect(preview.estimatedTargetDate).toBe('2026-08-15');
  });

  it('gives the exact age, and no age at all when there is no real one (fail closed, #595)', () => {
    const today = new Date('2026-08-15T09:00:00Z');
    expect(ageYearsFromDob('1996-08-16', today)).toBe(29);
    expect(ageYearsFromDob('1996-08-15', today)).toBe(30);
    expect(ageYearsFromDob('2025-08-15', today)).toBe(1);
    expect(ageYearsFromDob('2011-06-01', today)).toBe(15);
    expect(ageYearsFromDob('', today)).toBeNull();
    expect(ageYearsFromDob(null, today)).toBeNull();
    expect(ageYearsFromDob(undefined, today)).toBeNull();
    expect(ageYearsFromDob('not a date', today)).toBeNull();
    expect(ageYearsFromDob('1996-02-30', today)).toBeNull();
    expect(ageYearsFromDob('2026-08-15', today)).toBeNull();
    expect(ageYearsFromDob('2026-09-01', today)).toBeNull();
    expect(ageYearsFromDob('2025-08-16', today)).toBeNull();
  });

  it('computes no preview without a real age, never an assumed one (#595)', () => {
    const body = {
      sex: 'F',
      heightCm: 165,
      weightKg: 78,
      activity: 1.375,
      preset: 'LOSE',
      rate: 'STANDARD',
      startWeightKg: 78,
      targetWeightKg: 68,
      today: new Date('2026-12-20T09:00:00Z'),
    } as const;
    expect(buildGoalPreview({ ...body, dob: '' })).toBeNull();
    expect(buildGoalPreview({ ...body, dob: '2026-09-01' })).toBeNull();
    expect(buildGoalPreview({ ...body, dob: '2026-12-20' })).toBeNull();
    expect(buildGoalPreview({ ...body, dob: '2011-06-01' })?.ageYears).toBe(15);
  });

  it('estimates timelines only when the pace moves toward the target', () => {
    expect(estimateGoalWeeks(80, 70, -0.5)).toBe(20);
    expect(estimateGoalWeeks(70, 80, 0.5)).toBe(20);
    expect(estimateGoalWeeks(80, 70, 0.5)).toBeNull();
    expect(estimateGoalWeeks(80, 70, 0)).toBeNull();
    expect(estimateGoalWeeks(80, null, -0.5)).toBeNull();
  });

  it('formats timelines without false precision', () => {
    expect(formatGoalEta(null)).toBe('Not available');
    expect(formatGoalEta(0)).toBe('Goal reached');
    expect(formatGoalEta(5.2)).toBe('About 6\u00a0weeks');
    expect(formatGoalEta(20)).toBe('About 5\u00a0months');
    expect(formatGoalEta(110)).toBe('More than 2 years');
  });

  it('builds a safe tenant-aware energy preview', () => {
    const preview = previewOf({
      sex: 'M',
      dob: '1996-08-15',
      heightCm: 180,
      weightKg: 80,
      activity: 1.55,
      preset: 'LOSE',
      rate: 'CONSERVATIVE',
      startWeightKg: 80,
      targetWeightKg: 70,
      config: legacyConfig,
      today: new Date('2026-08-15T00:00:00Z'),
    });

    expect(preview.expectedWeeklyDeltaKg).toBe(-0.5);
    expect(preview.targetKcal).toBe(preview.tdeeKcal - 550);
    expect(preview.etaWeeks).toBe(20);
    expect(preview.estimatedTargetDate).toBe('2027-01-02');
    expect(preview.safetyIssue).toBeNull();
    expect(preview.paceAdjustment).toBeNull();
  });

  it('clamps an unsafe tenant pace and explains the limit instead of showing 70 kcal', () => {
    const preview = previewOf({
      sex: 'M',
      dob: '1994-01-01',
      heightCm: 174,
      weightKg: 95,
      activity: 1.2,
      preset: 'LOSE',
      rate: 'AGGRESSIVE',
      startWeightKg: 95,
      targetWeightKg: 85,
      config: legacyConfig,
      today: new Date('2024-08-17T00:00:00Z'),
    });

    expect(preview.targetKcal).toBeGreaterThanOrEqual(Math.ceil(preview.tdeeKcal * 0.75));
    expect(preview.targetKcal).not.toBe(70);
    expect(preview.targetKcal).toBeGreaterThan(1500);
    expect(preview.safetyIssue).toBeNull();
    expect(preview.paceAdjustment).not.toBeNull();
    expect(preview.paceAdjustment?.reasons).toEqual(['DEFICIT_CAP']);
    expect(preview.expectedWeeklyDeltaKg).toBeGreaterThan(-1);
    expect(preview.etaWeeks).toBeGreaterThan(10);
  });

  it('clamps STANDARD −1 kg/wk to the deficit cap and still allows create', () => {
    const preview = previewOf({
      sex: 'F',
      dob: '1996-01-01',
      heightCm: 165,
      weightKg: 70,
      activity: 1.375,
      preset: 'LOSE',
      rate: 'STANDARD',
      startWeightKg: 70,
      targetWeightKg: 60,
      config: legacyConfig,
      today: new Date('2026-08-15T00:00:00Z'),
    });

    expect(preview.expectedWeeklyDeltaKg).not.toBe(-1);
    expect(Math.abs(preview.dailyEnergyDeltaKcal)).toBeLessThan(1100);
    expect(preview.safetyIssue).toBeNull();
    expect(preview.paceAdjustment).not.toBeNull();
  });

  it('allows a coach override below the sex floor and marks it instead of blocking', () => {
    const preview = previewOf({
      sex: 'M',
      dob: '1994-01-01',
      heightCm: 174,
      weightKg: 95,
      activity: 1.2,
      preset: 'LOSE',
      rate: 'STANDARD',
      startWeightKg: 95,
      targetWeightKg: 85,
      targetKcal: 1100,
      today: new Date('2024-08-17T00:00:00Z'),
    });

    expect(preview.targetKcal).toBe(1100);
    expect(preview.safetyIssue).toBeNull();
    expect(preview.kcalOverridden).toBe(true);
    expect(preview.belowSexFloor).toBe(true);
    expect(preview.beyondRecommended).toBe(true);
  });
  it('gives the protein target computeTargets set, and none when it refuses (S08 intake O436)', () => {
    const demo = {
      sex: 'F',
      dob: '1994-03-12',
      heightCm: 165,
      weightKg: 78,
      activity: 1.375,
      preset: 'LOSE',
      rate: 'STANDARD',
      startWeightKg: 78,
      targetWeightKg: 68,
      today: new Date('2026-12-20T09:00:00Z'),
    } as const;
    const preview = previewOf(demo);
    expect(preview.bmrKcal).toBe(1490);
    expect(preview.tdeeKcal).toBe(2049);
    expect(preview.targetKcal).toBe(1639);
    expect(preview.proteinG).toBe(172);
    expect(preview.estimatedTargetDate).toBe('2027-06-28');
    const refused = previewOf({
      ...demo,
      dob: '1950-01-01',
      heightCm: 150,
      weightKg: 120,
      activity: 1.2,
      startWeightKg: 120,
    });
    expect(refused.safetyIssue).not.toBeNull();
    expect(refused.proteinG).toBeNull();
  });
});
