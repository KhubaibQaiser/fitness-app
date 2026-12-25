import { describe, expect, it } from 'vitest';
import { measuredOnLine, olderNote, vitalsWhen } from './vitals-form-date';

const NOW = new Date(2026, 11, 5, 9);

describe('measuredOnLine', () => {
  it.each([
    ['2026-12-05', 'Today'],
    ['2026-12-04', 'Friday, 4 December · yesterday'],
    ['2026-11-21', 'Saturday, 21 November · 14 days ago'],
  ])('%s: %s', (day, words) => expect(measuredOnLine(day, NOW)).toBe(words));
});

describe('vitalsWhen', () => {
  const first = { day: '2026-12-05', at: '2026-12-05T08:00:00.000Z' };
  const later = { day: '2026-12-05', at: '2026-12-05T08:20:00.000Z' };
  const nextDay = { day: '2026-12-06', at: '2026-12-05T23:10:00.000Z' };

  it('sends the time of the first press', () =>
    expect(vitalsWhen('2026-12-05', first, null)).toEqual({
      pressed: first,
      when: { recordedAt: first.at },
    }));

  it.each([later, nextDay])('sends the same time again after that: $at', (now) =>
    expect(vitalsWhen('2026-12-05', now, first)).toEqual({
      pressed: first,
      when: { recordedAt: first.at },
    }),
  );

  it('sends only the day for a day in the past', () =>
    expect(vitalsWhen('2026-12-01', later, first).when).toEqual({ recordedOn: '2026-12-01' }));

  it('takes a new time when the day is changed to today', () =>
    expect(vitalsWhen('2026-12-06', nextDay, first)).toEqual({
      pressed: nextDay,
      when: { recordedAt: nextDay.at },
    }));
});

describe('olderNote', () => {
  it('shows only for a day before the latest weight', () => {
    expect(olderNote('2026-11-28', '2026-11-28', 'Demo', '2026-12-05')).toBeNull();
    expect(olderNote('2026-11-21', undefined, 'Demo', '2026-12-05')).toBeNull();
    expect(olderNote('2026-11-21', '2026-11-28', 'Demo', '2026-12-05')).toBe(
      "Older than Demo's latest reading (28 Nov). It joins the history at 21 Nov, and the current figures stay as they are.",
    );
  });
});
