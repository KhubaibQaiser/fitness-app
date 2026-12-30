'use client';

import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { gdDrawnRows } from '@gymos/ui';
import { useGdListWindow } from '../../glass-deck/use-gd-list-window';

/**
 * The desktop list's drawn rows and handlers that keep one identity, so the memoised rows re-render only
 * when their own props change. Drawn beyond the scrolled window: the client who is up (the lens sits on it)
 * and the focused row's neighbours, so Tab and Shift+Tab always find the next row drawn.
 */
export const useTodayRail = (
  count: number,
  lens: number | null,
  viewportHeight: number,
  onJump: (id: string) => void,
) => {
  const win = useGdListWindow(count, 'desktop', viewportHeight);
  const [focused, setFocused] = useState<number | null>(null);
  const latest = useRef(onJump);
  useLayoutEffect(
    function syncRailJump() {
      latest.current = onJump;
    },
    [onJump],
  );
  const jump = useCallback((id: string) => latest.current(id), []);
  const pinned = focused === null ? [lens] : [lens, focused - 1, focused, focused + 1];
  return {
    drawn: gdDrawnRows(win, count, pinned),
    jump,
    onFocusRow: setFocused,
    onScroll: win.onScroll,
    onLayout: win.onLayout,
  };
};
