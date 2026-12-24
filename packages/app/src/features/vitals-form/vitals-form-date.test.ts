import { describe, expect, it } from 'vitest';
import { measuredOnLine, olderNote } from './vitals-form-date';

const NOW = new Date(2026, 11, 5, 9);

describe('measuredOnLine', () => {
  it.each([
    ['2026-12-05', 'Today'],
    ['2026-12-04', 'Friday, 4 December · yesterday'],
    ['2026-11-21', 'Saturday, 21 November · 14 days ago'],
  ])('%s: %s', (day, words) => expect(measuredOnLine(day, NOW)).toBe(words));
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
