'use client';

import { ViewTransition, type ReactNode } from 'react';
import { listRowTiming } from './list-row-timing';
import { useReducedMotion } from './use-reduced-motion';

/**
 * Web: wrap each row of a short list, keyed by the row, and change the list inside `startTransition`.
 * A view transition per row (motion.md §5.1) fades a removed row out and moves the rows below on the
 * compositor, never animating layout; globals.css holds the timing. Reduced motion: the rows snap and
 * the leaving row fades in 120 ms.
 */
export const ListRowMotion = ({ children }: { children: ReactNode }) => {
  const { move } = listRowTiming(useReducedMotion());
  return (
    <ViewTransition
      exit="gymos-row-exit"
      update={move ? 'gymos-row-move' : 'none'}
      enter="none"
      default="none"
    >
      {children}
    </ViewTransition>
  );
};
