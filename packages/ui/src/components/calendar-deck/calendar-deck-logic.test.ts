import { describe, expect, it } from 'vitest';
import {
  calendarDeckGrid,
  calendarDeckLayout,
  calendarDeckPlace,
  calendarDeckTarget,
  dateInWordsWithAge,
  deckDayName,
  deckMonthName,
  deckSaid,
  deckStep,
  gridMove,
} from './calendar-deck-logic';

const DOB = { min: '1906-12-20', max: '2026-12-20' };

describe('the Glass Deck calendar (shared design 9.58)', () => {
  it('names a day as O118 does: selected, unavailable with its side, today', () => {
    expect(deckDayName('1991-03-14', { ...DOB, selected: true, today: false })).toBe(
      'Thursday, 14 March 1991, selected',
    );
    expect(deckDayName('2026-12-20', { ...DOB, selected: false, today: true })).toBe(
      'Sunday, 20 December 2026, today',
    );
    expect(deckDayName('2026-12-21', { ...DOB, selected: false, today: false })).toBe(
      'Monday, 21 December 2026, unavailable, after the latest date',
    );
    expect(deckDayName('1906-12-19', { ...DOB, selected: false, today: false })).toBe(
      'Wednesday, 19 December 1906, unavailable, before the earliest date',
    );
  });

  it('names a month with its year, and says when it is chosen or unavailable', () => {
    expect(deckMonthName(1991, 2, { selected: true, available: true })).toBe(
      'March 1991, selected',
    );
    expect(deckMonthName(2026, 11, { selected: false, available: false })).toBe(
      'December 2026, unavailable',
    );
  });

  it('writes the helper line: the date in words and the age (O453)', () => {
    expect(dateInWordsWithAge('1994-03-12', '2026-12-20')).toBe('12 March 1994 · 32 years old');
    expect(dateInWordsWithAge('2025-12-20', '2026-12-20')).toBe('20 December 2025 · 1 year old');
    expect(dateInWordsWithAge('2025-12-21', '2026-12-20')).toBe(
      '21 December 2025 · under 1 year old',
    );
    expect(dateInWordsWithAge('1994-12-21', '2026-12-20')).toBe('21 December 1994 · 31 years old');
  });

  it('draws only the month’s own days: the neighbours’ cells stay empty (O456)', () => {
    // December 2026 starts on a Tuesday: one empty cell, then 31 days, then ten empty cells.
    const grid = calendarDeckGrid(2026, 11);
    expect(grid).toHaveLength(42);
    expect(grid[0]).toBeNull();
    expect(grid[1]).toBe('2026-12-01');
    expect(grid[31]).toBe('2026-12-31');
    expect(grid.slice(32).every((cell) => cell === null)).toBe(true);
  });

  it('opens on the chosen date, or on this month when empty (O454)', () => {
    expect(calendarDeckTarget('1994-03-12', '2026-12-20', DOB.min, DOB.max)).toBe('1994-03-12');
    expect(calendarDeckTarget('', '2026-12-20', DOB.min, DOB.max)).toBe('2026-12-20');
  });

  it('steps a month in the days, a year in the months, never in the years', () => {
    expect(deckStep('days', '2026-11-30', 1, DOB.min, DOB.max)).toBe('2026-12-20');
    expect(deckStep('days', '1994-03-31', -1, DOB.min, DOB.max)).toBe('1994-02-28');
    expect(deckStep('months', '1994-03-12', 1, DOB.min, DOB.max)).toBe('1995-03-12');
    expect(deckStep('years', '1994-03-12', 1, DOB.min, DOB.max)).toBeNull();
    expect(deckStep('days', '2026-12-05', 1, DOB.min, DOB.max)).toBeNull();
    expect(deckStep('months', '1906-12-25', -1, DOB.min, DOB.max)).toBeNull();
  });

  it('moves between the choices that can be picked: Left, Right, Up and Down by four, Home, End', () => {
    const open = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    expect(gridMove(open, 5, 'ArrowRight')).toBe(6);
    expect(gridMove(open, 5, 'ArrowUp')).toBe(1);
    expect(gridMove(open, 1, 'ArrowUp')).toBeNull();
    expect(gridMove(open, 5, 'End')).toBe(11);
    expect(gridMove([11], 11, 'ArrowLeft')).toBeNull();
    expect(gridMove(open, 5, 'Tab')).toBeNull();
  });

  it('places the popover 8 under the field, or 8 above when it does not fit with 16 to spare', () => {
    const field = { top: 200, bottom: 256, x: 120, width: 664 };
    expect(calendarDeckPlace(field, 366, 1000, false, 1440)).toEqual({
      top: 264,
      x: 120,
      above: false,
    });
    expect(calendarDeckPlace({ ...field, top: 600, bottom: 656 }, 366, 1000, false, 1440)).toEqual({
      top: 226,
      x: 120,
      above: true,
    });
    // Right to left the panel's start edge (its right) sits on the field's.
    expect(calendarDeckPlace(field, 366, 1000, true, 1440).x).toBe(444);
    const link = { ...field, x: 1239, width: 127 };
    expect(calendarDeckPlace(link, 366, 1000, false, 1440).x).toBe(1084);
    expect(calendarDeckPlace({ ...link, x: 40 }, 366, 1000, true, 1440).x).toBe(16);
  });

  it('is a sheet under 1024 and a popover from there', () => {
    expect(calendarDeckLayout(390)).toBe('sheet');
    expect(calendarDeckLayout(1023)).toBe('sheet');
    expect(calendarDeckLayout(1024)).toBe('pop');
  });
  it("says what the prototype's live region says on open, a view change and a pick (N3)", () => {
    expect(deckSaid.open('Date of birth', 1994, 2)).toBe('Choose date of birth. March 1994');
    expect(deckSaid.view('days', 1994, 2)).toBe('March 1994');
    expect(deckSaid.view('months', 1994, 2)).toBe('Choose a month');
    expect(deckSaid.view('years', 1994, 2)).toBe('Choose a year');
    expect(deckSaid.pick('1994-03-12')).toBe('Saturday, 12 March 1994, selected');
  });
});
