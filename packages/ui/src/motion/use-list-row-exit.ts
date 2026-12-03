'use client';

import { useEffect, useRef } from 'react';

/**
 * Calls `onExited` once a leaving row's fade (`ms`) has played, so the caller removes the row only then
 * (motion.md §5.1: the exit plays alone, then the rows close up). A row that stops leaving cancels it.
 * Both platforms read it beside their fade (Reanimated, or the CSS `.gymos-row-leaving`). A timer, not the
 * fade's end event, so a fade that never starts or is cancelled still removes the row (motion.md §1).
 */
export const useListRowExit = (leaving: boolean, ms: number, onExited?: () => void) => {
  const latest = useRef(onExited);
  useEffect(() => {
    latest.current = onExited;
  });
  useEffect(() => {
    if (!leaving) return undefined;
    const timer = setTimeout(() => latest.current?.(), ms);
    return () => clearTimeout(timer);
  }, [leaving, ms]);
};
