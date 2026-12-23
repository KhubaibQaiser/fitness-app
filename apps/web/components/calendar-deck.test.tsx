// @vitest-environment jsdom
import { act, type ReactElement, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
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

  it('leaves the age out of the server render: no server clock (review N8), never the native hint', () => {
    const out = html(
      <DateField label="Date of birth" value="1994-03-12" onChange={noop} hint="Optional" />,
    );
    expect(out).toMatch(/class="val"[^>]*>12 Mar 1994</);
    expect(out).not.toContain('years old');
    expect(out).not.toContain('Optional');
  });

  it('shows the date in words and the age from the browser clock once chosen (O453)', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 20, 12));
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    await act(async () => {
      root.render(<DateField label="Date of birth" value="1994-03-12" onChange={noop} />);
      await Promise.resolve();
    });
    const line = host.querySelector('.hlp')?.textContent;
    await act(async () => {
      root.unmount();
      await Promise.resolve();
    });
    host.remove();
    vi.useRealTimers();
    expect(line).toBe('12 March 1994 · 32 years old');
  });

  it('shows the caller’s own helper line in place of the age, and an error in place of it', () => {
    const field = (error: string | null) =>
      html(
        <DateField
          label="Measured on"
          value="2026-12-20"
          onChange={noop}
          helper="Sunday 20 December 2026"
          error={error}
        />,
      );
    expect(field(null)).toMatch(
      /aria-describedby="([^"]+)"[\s\S]*<p class="hlp" id="\1">Sunday 20/,
    );
    expect(field('Enter a date')).not.toContain('Sunday 20');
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
        label="Date of birth"
        value={value}
        opensOn="2026-12-20"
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

  it('takes earlier and later out of the tab order when there is nowhere to go (N2)', () => {
    expect(deck('')).toMatch(/aria-label="Next month" aria-disabled="true" tabindex="-1"/);
    expect(deck('')).not.toMatch(/aria-label="Previous month"[^>]*tabindex="-1"/);
  });

  it('has a polite live region, empty until it speaks after opening (N3)', () => {
    expect(deck('')).toContain('<div class="sr" aria-live="polite"></div>');
  });

  it('logs no React warning', () => {
    expect(errors).toEqual([]);
  });
});

describe('where the calendar opens (9.58, O454, O531)', () => {
  const monthShown = (field: ReactElement) => {
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: noop,
      removeEventListener: noop,
    }));
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    act(() => root.render(field));
    act(() => host.querySelector<HTMLButtonElement>('.dfld')?.click());
    const names = Array.from(document.querySelectorAll('dialog [aria-label^="Choose "]'), (el) =>
      el.getAttribute('aria-label'),
    );
    act(() => root.unmount());
    host.remove();
    return names;
  };
  const field = (value: string) => (
    <DateField label="Date of birth" value={value} opensOn="1996-12-20" onChange={noop} />
  );

  it('opens an empty field on the day the caller names', () => {
    expect(monthShown(field(''))).toEqual(['Choose month, December', 'Choose year, 1996']);
  });

  it('opens on the chosen date all the same', () => {
    expect(monthShown(field('1994-03-12'))).toEqual(['Choose month, March', 'Choose year, 1994']);
  });
});

describe('the disc behind the chosen day (9.58)', () => {
  const CELL = 44;
  const isShown = (el: Element) => el.closest('dialog')?.open === true;
  const cellOf = (el: Element) =>
    Array.from(el.parentElement?.querySelectorAll('.d') ?? []).indexOf(el);
  const layout = (of: (el: Element) => number) =>
    function (this: HTMLElement) {
      return isShown(this) ? of(this) : 0;
    };

  it('sits on the chosen day when the calendar opens on it', () => {
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: noop,
      removeEventListener: noop,
    }));
    const box = HTMLElement.prototype;
    vi.spyOn(box, 'offsetWidth', 'get').mockImplementation(layout(() => CELL));
    vi.spyOn(box, 'offsetHeight', 'get').mockImplementation(layout(() => CELL));
    vi.spyOn(box, 'offsetLeft', 'get').mockImplementation(layout((el) => (cellOf(el) % 7) * CELL));
    vi.spyOn(box, 'offsetTop', 'get').mockImplementation(
      layout((el) => Math.floor(cellOf(el) / 7) * CELL),
    );
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    act(() => root.render(<DateField label="Date of birth" value="1994-03-12" onChange={noop} />));
    act(() => host.querySelector<HTMLButtonElement>('.dfld')?.click());
    const disc = document.querySelector<HTMLElement>('.disc');
    const day = document.querySelector<HTMLElement>('.d.sel');
    expect(day?.textContent).toBe('12');
    expect(disc?.style.opacity).toBe('1');
    expect(disc?.style.transform).toBe(
      `translate(${String((day?.offsetLeft ?? 0) + 2)}px,${String((day?.offsetTop ?? 0) + 2)}px)`,
    );
    act(() => root.unmount());
    host.remove();
  });
});
