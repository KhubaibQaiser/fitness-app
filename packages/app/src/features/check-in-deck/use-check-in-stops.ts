'use client';

import type { KeyboardEvent } from 'react';
import type { CheckInForm } from './use-check-in-form';

type Stop = 1 | 2 | 3 | 4 | 5;
const clamp = (n: number): Stop => Math.min(5, Math.max(1, n)) as Stop;

/**
 * The adherence stops' keys (design 8.2): Left or Down the stop before, Right or Up the one after, Home and End
 * the ends, each chosen and focused; with nothing chosen the first arrow press chooses the focused stop.
 */
export const useCheckInStops = (f: CheckInForm, value: Stop | null) => {
  const buttons: Partial<Record<Stop, HTMLButtonElement | null>> = {};
  const choose = (stop: Stop) => {
    f.edit('adherence', stop);
    buttons[stop]?.focus();
  };
  return {
    ref: (stop: Stop) => (el: HTMLButtonElement | null) => {
      buttons[stop] = el;
      if (stop === (value ?? 1)) f.target('adherence')(el);
    },
    onKeyDown: (stop: Stop) => (e: KeyboardEvent<HTMLButtonElement>) => {
      const from = value ?? stop;
      const to =
        e.key === 'ArrowLeft' || e.key === 'ArrowDown'
          ? value === null
            ? stop
            : clamp(from - 1)
          : e.key === 'ArrowRight' || e.key === 'ArrowUp'
            ? value === null
              ? stop
              : clamp(from + 1)
            : e.key === 'Home'
              ? 1
              : e.key === 'End'
                ? 5
                : null;
      if (to === null) return;
      e.preventDefault();
      choose(to);
    },
  };
};
