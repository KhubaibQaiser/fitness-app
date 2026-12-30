import { useEffect, useRef, useState } from 'react';
import type { TamaguiElement } from 'tamagui';
import {
  addMonths,
  clampIso,
  daysInMonth,
  isAvailable,
  isCalendarKey,
  moveFocus,
  navBounds,
  parseIso,
  toIso,
  type Iso,
} from './calendar-math';

export type CalendarView = 'days' | 'month' | 'year';

type KeyEventLike = {
  key: string;
  shiftKey?: boolean;
  preventDefault?: () => void;
  currentTarget?: unknown;
};

/** Every cell that should take focus carries this attribute: the focused day, or the selected month or year. */
export const CURRENT_CELL = 'data-cal-current';

const isRtl = (target: unknown): boolean =>
  typeof Element !== 'undefined' &&
  target instanceof Element &&
  getComputedStyle(target).direction === 'rtl';

/** Web: focus the current cell inside the panel. Native has no DOM query and keeps its own focus. */
const focusCurrent = (container: unknown) => {
  if (typeof Element === 'undefined' || !(container instanceof Element)) return;
  const cell = container.querySelector(`[${CURRENT_CELL}]`);
  if (cell instanceof HTMLElement) cell.focus();
};

/**
 * The calendar's state: the view, and the focused day (its month is the one shown). Opening and each view
 * change move focus to the current cell (non-blocking 4); in the day grid the arrows move it (roving
 * tabindex) and Enter or Space picks it. Escape belongs to the popover, which returns focus to the field.
 */
export const useCalendar = ({
  value,
  today,
  min,
  max,
  onPick,
}: {
  value: string;
  today: Iso;
  min: Iso;
  max: Iso;
  onPick: (iso: Iso) => void;
}) => {
  const [view, setView] = useState<CalendarView>('days');
  const [focus, setFocus] = useState(() =>
    clampIso(parseIso(value) !== null ? value : today, min, max),
  );
  const containerRef = useRef<TamaguiElement | null>(null);
  const wantsFocus = useRef(true);
  const at = parseIso(focus) ?? { y: 0, m: 0, d: 1 };

  useEffect(
    function focusCurrentCell() {
      if (!wantsFocus.current) return;
      wantsFocus.current = false;
      focusCurrent(containerRef.current);
    },
    [view, focus],
  );

  const moveTo = (y: number, m: number) =>
    setFocus(clampIso(toIso(y, m, Math.min(at.d, daysInMonth(y, m))), min, max));
  const show = (next: CalendarView) => {
    wantsFocus.current = true;
    setView(next);
  };

  return {
    view,
    focus,
    year: at.y,
    month: at.m,
    containerRef,
    ...navBounds(view, focus, min, max),
    showMonths: () => show('month'),
    showYears: () => show('year'),
    step: (months: number) => setFocus(clampIso(addMonths(focus, months), min, max)),
    pickDay: (iso: Iso) => {
      if (isAvailable(iso, min, max)) onPick(iso);
    },
    pickMonth: (m: number) => {
      moveTo(at.y, m);
      show('days');
    },
    pickYear: (y: number) => {
      moveTo(y, at.m);
      show('month');
    },
    /** On the day grid only, so keys on the header's buttons press those buttons. */
    onDayKeyDown: (event: KeyEventLike) => {
      if (isCalendarKey(event.key)) {
        event.preventDefault?.();
        wantsFocus.current = true;
        setFocus(
          moveFocus(focus, event.key, {
            shift: event.shiftKey === true,
            rtl: isRtl(event.currentTarget),
            min,
            max,
          }),
        );
      } else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault?.();
        if (isAvailable(focus, min, max)) onPick(focus);
      }
    },
  };
};
