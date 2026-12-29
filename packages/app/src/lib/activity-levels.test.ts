import { describe, expect, it } from 'vitest';
import { ACTIVITY_LEVELS, ACTIVITY_OPTIONS, activityNumber } from './activity-levels';

describe('activity levels', () => {
  it('keeps the string values and labels in display order', () => {
    expect(ACTIVITY_LEVELS).toEqual([
      { value: '1.2', label: 'Sedentary' },
      { value: '1.375', label: 'Light' },
      { value: '1.55', label: 'Moderate' },
      { value: '1.725', label: 'Very' },
      { value: '1.9', label: 'Athlete' },
    ]);
  });

  it('keeps the numerical options and labels in display order', () => {
    expect(ACTIVITY_OPTIONS).toEqual([
      { value: 1.2, label: 'Sedentary' },
      { value: 1.375, label: 'Light' },
      { value: 1.55, label: 'Moderate' },
      { value: 1.725, label: 'Very' },
      { value: 1.9, label: 'Athlete' },
    ]);
  });

  it('looks up each factor and returns null for an empty selection', () => {
    expect(activityNumber('1.2')).toBe(1.2);
    expect(activityNumber('1.375')).toBe(1.375);
    expect(activityNumber('1.55')).toBe(1.55);
    expect(activityNumber('1.725')).toBe(1.725);
    expect(activityNumber('1.9')).toBe(1.9);
    expect(activityNumber(null)).toBeNull();
  });
});
