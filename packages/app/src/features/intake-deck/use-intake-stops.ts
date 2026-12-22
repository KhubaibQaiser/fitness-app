'use client';

import { useRef, type KeyboardEvent } from 'react';
import { ACTIVITY_LEVELS } from '../../lib/activity-levels';
import type { IntakeModel } from './use-intake-screen';

const LAST = ACTIVITY_LEVELS.length - 1;

/**
 * The activity stops' keys (shared 9.45, design 8): Left or Down the stop before, Right or Up the one after, Home and
 * End the ends, each chosen and focused; with nothing chosen the first arrow chooses the focused stop.
 */
export const useIntakeStops = (m: IntakeModel, at: number | null) => {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const choose = (i: number) => {
    const level = ACTIVITY_LEVELS[i];
    if (level === undefined) return;
    m.choose({ activity: level.value }, ['activity']);
    buttons.current[i]?.focus();
  };
  return {
    choose,
    ref: (i: number) => (el: HTMLButtonElement | null) => {
      buttons.current[i] = el;
      if (i === (at ?? 0)) m.target('activity')(el);
    },
    onKeyDown: (i: number) => (e: KeyboardEvent<HTMLButtonElement>) => {
      const from = at ?? i;
      const back = e.key === 'ArrowLeft' || e.key === 'ArrowDown';
      const forth = e.key === 'ArrowRight' || e.key === 'ArrowUp';
      const to =
        back || forth
          ? at === null
            ? i
            : Math.min(LAST, Math.max(0, from + (back ? -1 : 1)))
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? LAST
              : null;
      if (to === null) return;
      e.preventDefault();
      choose(to);
    },
  };
};
