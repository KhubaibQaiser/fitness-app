'use client';

import type { KeyboardEvent } from 'react';
import { isAdherenceRating, type AdherenceRating } from '../../lib/format/adherence';
import type { CheckInForm } from './use-check-in-form';

const step = (from: AdherenceRating, by: -1 | 1): AdherenceRating => {
  const next = from + by;
  return isAdherenceRating(next) ? next : from;
};

/**
 * The adherence stops' keys (design 8.2): Left or Down the stop before, Right or Up the one after, Home and End
 * the ends, each chosen and focused; with nothing chosen the first arrow press chooses the focused stop.
 */
export const useCheckInStops = (f: CheckInForm, value: AdherenceRating | null) => {
  const buttons: Partial<Record<AdherenceRating, HTMLButtonElement | null>> = {};
  const choose = (stop: AdherenceRating) => {
    f.edit('adherence', stop);
    buttons[stop]?.focus();
  };
  return {
    ref: (stop: AdherenceRating) => (el: HTMLButtonElement | null) => {
      buttons[stop] = el;
      if (stop === (value ?? 1)) f.target('adherence')(el);
    },
    onKeyDown: (stop: AdherenceRating) => (e: KeyboardEvent<HTMLButtonElement>) => {
      const to =
        e.key === 'ArrowLeft' || e.key === 'ArrowDown'
          ? value === null
            ? stop
            : step(value, -1)
          : e.key === 'ArrowRight' || e.key === 'ArrowUp'
            ? value === null
              ? stop
              : step(value, 1)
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
