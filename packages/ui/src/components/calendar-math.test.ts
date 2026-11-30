import { describe, expect, it } from 'vitest';
import {
  addMonths,
  addYears,
  dayLabel,
  isAvailable,
  monthAvailable,
  monthGrid,
  moveFocus,
  parseIso,
  rangeFor,
  shortDate,
  todayIso,
  yearRange,
} from './calendar-math';

// The mock's demo clock: Monday 23 November 2026, local noon.
const NOW = new Date(2026, 10, 23, 12, 0, 0);
const TODAY = todayIso(NOW);
const DOB = { min: '1906-11-23', max: '2026-11-22' };

describe('kit calendar dates, on a fixed clock', () => {
  it('reads today from the device calendar', () => {
    expect(TODAY).toBe('2026-11-23');
  });

  it('rejects dates that do not exist, and keeps the leap day', () => {
    expect(parseIso('2026-02-29')).toBeNull();
    expect(parseIso('2024-02-29')).toEqual({ y: 2024, m: 1, d: 29 });
    expect(parseIso('14/03/1991')).toBeNull();
  });

  it('moves by months and years across month and year edges, keeping the day where it can', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2024-01-31', 1)).toBe('2024-02-29');
    expect(addMonths('2026-12-15', 1)).toBe('2027-01-15');
    expect(addMonths('2026-01-15', -1)).toBe('2025-12-15');
    expect(addYears('2024-02-29', 1)).toBe('2025-02-28');
    expect(addYears('2024-02-29', 4)).toBe('2028-02-29');
  });

  it('draws 42 days, Monday first, with the months around it', () => {
    const november = monthGrid(2026, 10);
    expect(november).toHaveLength(42);
    expect(november[0]).toBe('2026-10-26');
    expect(november[6]).toBe('2026-11-01');
    expect(november[41]).toBe('2026-12-06');
    expect(monthGrid(2024, 1)).toContain('2024-02-29');
  });

  it('makes every day after the latest date unavailable, next month’s days included (fix b)', () => {
    const late = monthGrid(2026, 10).filter((day) => !isAvailable(day, DOB.min, DOB.max));
    expect(late[0]).toBe('2026-11-23');
    expect(late.at(-1)).toBe('2026-12-06');
    expect(late).toHaveLength(14);
  });

  it('starts the year list at the earliest allowed year, about 120 years back (fix a)', () => {
    const range = rangeFor(TODAY, undefined, '2026-11-22');
    expect(range.min).toBe('1906-01-01');
    const years = yearRange(range.min, range.max);
    expect(years[0]).toBe(1906);
    expect(years.at(-1)).toBe(2026);
    expect(yearRange('1990-06-01', '1991-01-01')).toEqual([1990, 1991]);
  });

  it('offers a month while any of its days is in range', () => {
    expect(monthAvailable(2026, 10, DOB.min, DOB.max)).toBe(true);
    expect(monthAvailable(2026, 11, DOB.min, DOB.max)).toBe(false);
    expect(monthAvailable(1906, 10, DOB.min, DOB.max)).toBe(true);
    expect(monthAvailable(1906, 9, DOB.min, DOB.max)).toBe(false);
  });

  it('moves keyboard focus by day, week, month and year, mirrored in RTL and kept in range', () => {
    const ltr = { shift: false, rtl: false, ...DOB };
    expect(moveFocus('1991-03-14', 'ArrowRight', ltr)).toBe('1991-03-15');
    expect(moveFocus('1991-03-14', 'ArrowRight', { ...ltr, rtl: true })).toBe('1991-03-13');
    expect(moveFocus('1991-03-14', 'ArrowDown', ltr)).toBe('1991-03-21');
    expect(moveFocus('1991-03-31', 'PageDown', ltr)).toBe('1991-04-30');
    expect(moveFocus('1992-02-29', 'PageDown', { ...ltr, shift: true })).toBe('1993-02-28');
    expect(moveFocus('1991-03-14', 'Home', ltr)).toBe('1991-03-11');
    expect(moveFocus('1991-03-14', 'End', ltr)).toBe('1991-03-17');
    expect(moveFocus('2026-11-20', 'ArrowDown', ltr)).toBe('2026-11-22');
    expect(moveFocus('1906-11-24', 'ArrowUp', ltr)).toBe('1906-11-23');
  });

  it('names each day in full for screen readers', () => {
    expect(dayLabel('1991-03-14', { today: false, selected: true, available: true })).toBe(
      'Thursday, 14 March 1991, selected',
    );
    expect(dayLabel('2026-11-23', { today: true, selected: false, available: false })).toBe(
      'Monday, 23 November 2026, unavailable, today',
    );
    expect(shortDate('1991-03-14')).toBe('14 Mar 1991');
  });
});
