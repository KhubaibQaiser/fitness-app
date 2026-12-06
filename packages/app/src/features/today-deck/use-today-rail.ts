'use client';

import { useCallback, useRef } from 'react';
import { useGdListWindow } from '../../glass-deck/use-gd-list-window';

/**
 * The desktop list's drawn window and a jump that keeps one identity, so the memoised rows re-render only
 * when their own props change. The client who is up is always drawn (the lens sits on it), even scrolled away.
 */
export const useTodayRail = (
  count: number,
  lens: number | null,
  viewportHeight: number,
  onJump: (id: string) => void,
) => {
  const win = useGdListWindow(count, 'desktop', viewportHeight);
  const latest = useRef(onJump);
  latest.current = onJump;
  const jump = useCallback((id: string) => latest.current(id), []);
  const drawn: number[] = [];
  for (let i = win.start; i < win.end; i += 1) drawn.push(i);
  if (lens !== null && lens >= 0 && (lens < win.start || lens >= win.end)) {
    drawn.push(lens);
    drawn.sort((a, b) => a - b);
  }
  return { drawn, jump, onScroll: win.onScroll, onLayout: win.onLayout };
};
