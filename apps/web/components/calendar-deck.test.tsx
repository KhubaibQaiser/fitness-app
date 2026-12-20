import type { ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

/**
 * The web date field and its calendar panel in Glass Deck (shared design.md 9.58, O452 to O456). Server render, as
 * the web build first paints, with React logging no warning.
 */

vi.mock('react-native', () => vi.importActual('react-native-web'));

const { DateField } = await import('../../../packages/ui/src/components/date-field');
const { CalendarDeck } =
  await import('../../../packages/ui/src/components/calendar-deck/calendar-deck');

const errors: unknown[][] = [];
beforeAll(() => {
  vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => errors.push(args));
});
afterAll(() => {
  vi.restoreAllMocks();
});

const html = (node: ReactNode) => renderToString(node);
const noop = () => undefined;

describe('the date field (9.58)', () => {
  it('is the field well as one button: label, red asterisk, the date day first, no line while empty', () => {
    const out = html(<DateField label="Date of birth" value="" onChange={noop} required />);
    expect(out).toMatch(
      /<button[^>]*class="dfld"[^>]*aria-haspopup="dialog"[^>]*aria-expanded="false"/,
    );
    expect(out).toContain('<i class="req" aria-hidden="true">*</i>');
    expect(out).not.toContain('class="hlp"');
    expect(out).not.toContain('aria-describedby');
  });

  it('shows the date in words and the age under the field once chosen (O453), never the native hint', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 20, 12));
    const out = html(
      <DateField label="Date of birth" value="1994-03-12" onChange={noop} hint="Optional" />,
    );
    vi.useRealTimers();
    expect(out).toMatch(/class="val"[^>]*>12 Mar 1994</);
    expect(out).toContain('12 March 1994 · 32 years old');
    expect(out).not.toContain('Optional');
  });

  it('puts the error in the helper line’s place, with the error edge', () => {
    const out = html(
      <DateField label="Date of birth" value="" onChange={noop} error="Enter a date of birth" />,
    );
    expect(out).toContain('class="gd-date bad"');
    expect(out).toMatch(/<p class="msg" id="[^"]+"><svg/);
    expect(out).toContain('Enter a date of birth');
    expect(out).toContain('aria-invalid="true"');
  });
});

describe('the calendar panel (9.58)', () => {
  const deck = (value: string) =>
    html(
      <CalendarDeck
        value={value}
        today="2026-12-20"
        min="1906-12-20"
        max="2026-12-20"
        reduced={false}
        onPick={noop}
      />,
    );

  it('opens on this month when empty (O454), today ringed and focusable', () => {
    const out = deck('');
    expect(out).toContain('aria-label="Choose month, December"');
    expect(out).toContain('aria-label="Choose year, 2026"');
    expect(out).toMatch(
      /class="d today" tabindex="0"[^>]*aria-label="Sunday, 20 December 2026, today"/,
    );
  });

  it('draws no day of the months around: their cells stay empty and hidden (O456)', () => {
    const out = deck('');
    // December 2026: one empty cell before the 1st, ten after the 31st.
    expect(out.match(/<span class="d e" aria-hidden="true"><\/span>/g)).toHaveLength(11);
    expect(out).not.toContain('November 2026,');
    expect(out).not.toContain('January 2027,');
  });

  it('dims a day after the latest date, says why, and never strikes it through (O452)', () => {
    const out = deck('');
    expect(out).toContain(
      'aria-disabled="true" aria-label="Monday, 21 December 2026, unavailable, after the latest date"',
    );
    expect(out).not.toContain('line-through');
  });

  it('opens on the chosen date, on the lens', () => {
    const out = deck('1994-03-12');
    expect(out).toContain('aria-label="Choose month, March"');
    expect(out).toMatch(
      /class="d sel" tabindex="0"[^>]*aria-pressed="true" aria-label="Saturday, 12 March 1994, selected"/,
    );
    expect(out).toContain('aria-label="Previous month"');
  });

  it('logs no React warning', () => {
    expect(errors).toEqual([]);
  });
});
