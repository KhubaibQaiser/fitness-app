import { describe, expect, it } from 'vitest';
import type { Vitals } from '@gymos/contracts';
import { vitalsOnFile } from './vitals-on-file';

const row = (over: Partial<Vitals>): Vitals => ({
  id: 'new',
  recordedAt: '2026-12-08T23:00:00Z',
  recordedOn: '2026-12-09',
  weightKg: null,
  bodyFatPct: null,
  muscleMassKg: null,
  chestCm: null,
  waistCm: null,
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
  ...over,
});
const body = { weightKg: 77.1107, waistCm: 101.6, recordedOn: '2026-12-09' };
const saved = { weightKg: 77.11, waistCm: 101.6 };

describe('vitalsOnFile', () => {
  it('finds the reading, rounded as the server stores it', () =>
    expect(vitalsOnFile([row(saved)], new Set(), body)).toBe(true));
  it('does not compare the time, which the server writes in its own way', () =>
    expect(
      vitalsOnFile([row(saved)], new Set(), { ...body, recordedAt: '2026-12-09T08:00:00.000Z' }),
    ).toBe(true));
  it('does not take a reading that was there before', () =>
    expect(vitalsOnFile([row(saved)], new Set(['new']), body)).toBe(false));
  it('does not take another value, day or a missing field', () => {
    expect(vitalsOnFile([row({ ...saved, weightKg: 77.3 })], new Set(), body)).toBe(false);
    expect(vitalsOnFile([row({ weightKg: 77.11 })], new Set(), body)).toBe(false);
    expect(vitalsOnFile([row({ ...saved, recordedOn: '2026-12-10' })], new Set(), body)).toBe(
      false,
    );
  });
});
