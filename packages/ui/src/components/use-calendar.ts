import { useEffect, useRef, useState } from 'react';
import {
  addMonths,
  clampIso,
  daysInMonth,
  isAvailable,
  isCalendarKey,
  moveFocus,
  parseIso,
  toIso,
  type Iso,
} from './calendar-math';

export type CalendarView = 'days' | 'month' | 'year';

type Focusable = { focus: () => void };
type KeyEventLike = {
  key: string;
  shiftKey?: boolean;
  preventDefault?: () => void;
  currentTarget?: unknown;
};

const isRtl = (target: unknown): boolean =>
  typeof Element !== 'undefined' &&
  target instanceof Element &&
  getComputedStyle(target).direction === 'rtl';

/**
 * The calendar's state: the view, and the focused day (its month is the one shown). Keys move the focus
 * (roving tabindex) and Enter or Space picks it. Escape belongs to the popover, which closes and returns
 * focus to the field.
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
  const [byKeyboard, setByKeyboard] = useState(false);
  const dayRefs = useRef(new Map<Iso, Focusable>());
  const at = parseIso(focus) ?? { y: 0, m: 0, d: 1 };

  useEffect(() => {
    if (byKeyboard) dayRefs.current.get(focus)?.focus();
  }, [focus, byKeyboard]);

  const moveTo = (y: number, m: number) =>
    setFocus(clampIso(toIso(y, m, Math.min(at.d, daysInMonth(y, m))), min, max));

  return {
    view,
    focus,
    year: at.y,
    month: at.m,
    dayRefs,
    canPrev: toIso(at.y, at.m, 1) > min,
    canNext: toIso(at.y, at.m, daysInMonth(at.y, at.m)) < max,
    showMonths: () => setView('month'),
    showYears: () => setView('year'),
    step: (months: number) => setFocus(clampIso(addMonths(focus, months), min, max)),
    pickDay: (iso: Iso) => {
      if (isAvailable(iso, min, max)) onPick(iso);
    },
    pickMonth: (m: number) => {
      moveTo(at.y, m);
      setView('days');
    },
    pickYear: (y: number) => {
      moveTo(y, at.m);
      setView('month');
    },
    onKeyDown: (event: KeyEventLike) => {
      if (view !== 'days') return;
      if (isCalendarKey(event.key)) {
        event.preventDefault?.();
        setByKeyboard(true);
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
