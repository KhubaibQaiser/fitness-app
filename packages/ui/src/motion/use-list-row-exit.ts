'use client';

import { useEffect, useRef } from 'react';

/**
 * Calls `onExited` once a leaving row's fade (`ms`) has played, so the caller removes the row only then
 * (motion.md §5.1: the exit plays alone, then the rows close up). A row that stops leaving cancels it.
 * Native reads this beside its Reanimated fade; on web the CSS fade's own `animationend` calls `onExited`.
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
