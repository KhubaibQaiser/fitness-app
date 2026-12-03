'use client';

import { ViewTransition, type AnimationEvent, type ReactNode } from 'react';
import { listRowTiming } from './list-row-timing';
import { useReducedMotion } from './use-reduced-motion';

export type ListRowMotionProps = {
  children: ReactNode;
  /** The row is going: it fades in place at `fast`, then `onExited` fires and the caller removes it. */
  leaving?: boolean;
  /** Remove the row here, inside `startTransition` on web, so the rows below close up at `base`. */
  onExited?: () => void;
};

/**
 * Web: wrap each row of a short list, keyed by the row (motion.md §5.1). The view transition sits above
 * the wrapper, the row's first DOM node, because React gives `exit` only to a ViewTransition with no DOM
 * node above it in the removed subtree. Rows below move on the compositor; globals.css holds the timing.
 * A row that already faded (`leaving`) takes no exit, so under reduced motion (no move) nothing transitions.
 * `onExited` follows the fade's own end (CSS, 120 ms under reduced motion), not a timer, so they never drift.
 */
export const ListRowMotion = ({ children, leaving = false, onExited }: ListRowMotionProps) => {
  const { move } = listRowTiming(useReducedMotion());
  const ended = (event: AnimationEvent) => {
    if (leaving && event.target === event.currentTarget) onExited?.();
  };
  return (
    <ViewTransition
      exit={leaving ? 'none' : 'gymos-row-exit'}
      update={move ? 'gymos-row-move' : 'none'}
      enter="none"
      default="none"
    >
      {/* A plain element: Tamagui's view types don't carry the DOM's `onAnimationEnd`. */}
      <div {...(leaving && { className: 'gymos-row-leaving' })} onAnimationEnd={ended}>
        {children}
      </div>
    </ViewTransition>
  );
};
