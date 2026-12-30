'use client';

import { useEffect, type RefObject } from 'react';

/** A wheel that reports lines (a mouse in Firefox): one line is this many px. */
const LINE = 40;

/**
 * Web, desktop: the wheel or trackpad over the fixed title row and plate scrolls the tray under
 * them, so no part of the column is dead to it. Sideways moves and a pinch (Control + wheel) are left alone.
 */
export const useClientsWheel = (
  head: RefObject<unknown>,
  scroller: RefObject<{ getScrollableNode: () => unknown } | null>,
  on: boolean,
) => {
  useEffect(
    function forwardHeaderWheel() {
      const el = head.current;
      if (!on || !(el instanceof HTMLElement)) return undefined;
      const onWheel = (e: WheelEvent) => {
        const node = scroller.current?.getScrollableNode();
        if (!(node instanceof HTMLElement) || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY))
          return;
        node.scrollBy({ top: e.deltaMode === 1 ? e.deltaY * LINE : e.deltaY });
      };
      el.addEventListener('wheel', onWheel, { passive: true });
      return () => el.removeEventListener('wheel', onWheel);
    },
    [head, scroller, on],
  );
};
