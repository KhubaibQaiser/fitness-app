import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import {
  isAvailable,
  isCalendarKey,
  MONTHS,
  moveFocus,
  parseIso,
  yearRange,
  type Iso,
} from '../calendar-math';
import {
  calendarDeckTarget,
  deckMonthOpen,
  deckMoveTo,
  deckSaid,
  deckStep,
  gridMove,
  type DeckView,
} from './calendar-deck-logic';
import { deckShownKey, useCalendarSwap } from './use-calendar-swap';

/** The cell that takes focus: the focused day, or the focused month or year. */
const CURRENT = 'data-cal-current';

const at = (iso: Iso) => {
  const p = parseIso(iso);
  if (p === null) throw new Error(`Calendar: "${iso}" is not a YYYY-MM-DD date`);
  return p;
};

/**
 * The panel's state (9.58): the view, the focused day (its month is the one shown) and, in the month and year
 * lists, the focused choice. Opening and every change of view or month move focus to the current cell once the
 * new body has arrived; the arrows move it in the days (roving tabindex) and in the lists. A day is picked with a
 * press, Enter or Space (it is a `button`); the panel's owner closes it.
 */
export const useCalendarDeck = ({
  value,
  opensOn,
  min,
  max,
  reduced,
  onPick,
  label,
}: {
  label: string;
  value: string;
  opensOn: Iso;
  min: Iso;
  max: Iso;
  reduced: boolean;
  onPick: (iso: Iso) => void;
}) => {
  const [view, setView] = useState<DeckView>('days');
  const [focus, setFocus] = useState(() => calendarDeckTarget(value, opensOn, min, max));
  const [cell, setCell] = useState<number | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const wantsFocus = useRef(true);
  const { y, m } = at(focus);
  const swap = useCalendarSwap({ view, y, m }, reduced);
  const shownKey = deckShownKey(swap.shown);
  // The polite region's words (9.58 Names): set 60 ms after opening, as the prototype does, so it is heard.
  const [said, setSaid] = useState('');
  const opening = useRef({ label, y, m });
  useEffect(() => {
    const at0 = opening.current;
    const t = setTimeout(() => setSaid(deckSaid.open(at0.label, at0.y, at0.m)), 60);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!wantsFocus.current || !swap.settled) return;
    const node = bodyRef.current?.querySelector(`[${CURRENT}]`);
    if (node instanceof HTMLElement) {
      wantsFocus.current = false;
      node.focus({ preventScroll: true });
    }
  }, [shownKey, swap.settled, focus, cell]);

  // The year list opens with the chosen year centred.
  useLayoutEffect(() => {
    if (swap.shown.view !== 'years') return;
    const list = bodyRef.current?.querySelector('.yscroll');
    const chosen = list?.querySelector('.c.sel');
    if (list instanceof HTMLElement && chosen instanceof HTMLElement)
      list.scrollTop = chosen.offsetTop - list.clientHeight / 2 + chosen.offsetHeight / 2;
  }, [shownKey, swap.shown.view]);

  const show = (next: DeckView, where: { y: number; m: number } = { y, m }) => {
    wantsFocus.current = true;
    setCell(null);
    setView(next);
    setSaid(deckSaid.view(next, where.y, where.m));
  };
  const months = MONTHS.map((_, i) => i).filter((i) => deckMonthOpen(y, i, min, max));
  const years = yearRange(min, max);

  return {
    said,
    view,
    y,
    m,
    focus,
    bodyRef,
    shown: swap.shown,
    motion: swap.motion,
    shownKey,
    currentAttr: CURRENT,
    months,
    years,
    canEarlier: deckStep(view, focus, -1, min, max) !== null,
    canLater: deckStep(view, focus, 1, min, max) !== null,
    /** The focused choice in the month or year list (roving tabindex). */
    cellNow: cell ?? (view === 'years' ? y : m),
    step: (dir: -1 | 1) => {
      const next = deckStep(view, focus, dir, min, max);
      if (next !== null) setFocus(next);
    },
    /** A pill: open its view, or return to the days when it is already open. */
    toggle: (next: 'months' | 'years') => show(view === next ? 'days' : next),
    pickDay: (iso: Iso) => {
      if (!isAvailable(iso, min, max)) return;
      setFocus(iso);
      setSaid(deckSaid.pick(iso));
      onPick(iso);
    },
    pickMonth: (month: number) => {
      if (!deckMonthOpen(y, month, min, max)) return;
      setFocus(deckMoveTo(focus, y, month, min, max));
      show('days', at(deckMoveTo(focus, y, month, min, max)));
    },
    pickYear: (year: number) => {
      setFocus(deckMoveTo(focus, year, m, min, max));
      show('days', at(deckMoveTo(focus, year, m, min, max)));
    },
    onDaysKey: (event: KeyboardEvent<HTMLElement>) => {
      if (!isCalendarKey(event.key)) return;
      event.preventDefault();
      wantsFocus.current = true;
      setFocus(
        moveFocus(focus, event.key, {
          shift: event.shiftKey,
          rtl: getComputedStyle(event.currentTarget).direction === 'rtl',
          min,
          max,
        }),
      );
    },
    onGridKey: (event: KeyboardEvent<HTMLElement>) => {
      const open = view === 'years' ? years : months;
      const next = gridMove(open, cell ?? (view === 'years' ? y : m), event.key);
      if (next === null) return;
      event.preventDefault();
      wantsFocus.current = true;
      setCell(next);
    },
  };
};

export type CalendarDeckModel = ReturnType<typeof useCalendarDeck>;
