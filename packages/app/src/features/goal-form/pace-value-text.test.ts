import { describe, expect, it } from 'vitest';
import { buildPaceControlView } from '../../lib/pace-control';
import { paceValueText } from './pace-value-text';

const NBSP = ' ';
const input = {
  sex: 'M',
  ageYears: 30,
  heightCm: 180,
  weightKg: 80,
  activity: 1.55,
  rate: 'STANDARD',
} as const;

describe('the pace slider’s value line, as drawn (F5b review B7)', () => {
  it('reads "Standard · 0.5 kg a week · 1,890 kcal a day" in the coach’s unit', () => {
    const view = buildPaceControlView({ ...input, preset: 'LOSE' });
    const kg = Math.abs(view.expectedWeeklyDeltaKg);
    expect(paceValueText(view, 'kg')).toBe(
      `Standard · ${String(Number(kg.toFixed(2)))}${NBSP}kg a week · ${view.value.toLocaleString('en-PK')}${NBSP}kcal a day`,
    );
    expect(paceValueText(view, 'lb')).toMatch(
      new RegExp(`^Standard · [\\d.]+${NBSP}lb a week · [\\d,]+${NBSP}kcal a day$`),
    );
  });

  it('leaves the weekly part out when the pace changes nothing', () => {
    expect(paceValueText({ label: 'Standard', value: 2310, expectedWeeklyDeltaKg: 0 }, 'kg')).toBe(
      `Standard · 2,310${NBSP}kcal a day`,
    );
  });
});
