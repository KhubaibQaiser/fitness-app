'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { haptic } from '@gymos/platform';
import {
  GD_SCRUB,
  gdScrubDragTop,
  gdScrubJumpTop,
  gdScrubOnThumb,
  gdScrubStrip,
  gdScrubThumbY,
} from '@gymos/ui';
import type { GdScrubberProps } from './gd-scrubber-types';

/**
 * The scrubber's state and drag (9.19), the same on web and native; each platform feeds it the press and the
 * moves of its own pointer. It shows on any scroll and hides 1400 ms after the last one, or after a drag ends;
 * a press on the thumb follows it, a press elsewhere on the strip first jumps the list there; and each change
 * of the bubble's word during a drag ticks the haptic.
 */
export const useGdScrubber = (p: GdScrubberProps) => {
  const { enabled, scrollTop, onScrollTo } = p;
  const strip = p.strip ?? gdScrubStrip(p.layout, p.columnHeight, p.safeBottom);
  const range = {
    scrollHeight: p.scrollHeight,
    clientHeight: p.clientHeight,
    stripHeight: strip.height,
  };
  const [shown, setShown] = useState(false);
  const [dragging, setDragging] = useState(false);
  // The handlers outlive a render (a gesture holds them), so they read the latest values from here.
  const live = useRef({ scrollTop, range, onScrollTo });
  useLayoutEffect(function syncScrubberPosition() {
    live.current = { scrollTop, range, onScrollTo };
  });
  const start = useRef<number | null>(null);
  const seen = useRef(scrollTop);
  // An empty list has no row to name, and a short one has no scrubber: ask only while it is on.
  const word = enabled ? p.wordAt(scrollTop) : '';
  const lastWord = useRef(word);

  useEffect(
    function keepScrubberVisibleDuringScroll() {
      if (!enabled) {
        // Off mid-drag: the strip is gone and will never see its release, so the drag ends here.
        start.current = null;
        setDragging(false);
        setShown(false);
        return undefined;
      }
      if (seen.current !== scrollTop) {
        seen.current = scrollTop;
        setShown(true);
      }
      if (dragging) return undefined;
      const timer = setTimeout(() => setShown(false), GD_SCRUB.show.hideAfterMs);
      return () => clearTimeout(timer);
    },
    [enabled, scrollTop, dragging],
  );

  useEffect(
    function tickWhenScrubWordChanges() {
      if (dragging && lastWord.current !== word) haptic('step');
      lastWord.current = word;
    },
    [dragging, word],
  );

  return {
    strip,
    shown,
    dragging,
    word,
    thumbY: gdScrubThumbY(scrollTop, range),
    /** A press at `y`, measured from the strip's top. */
    begin: (y: number) => {
      const { scrollTop: top, range: r, onScrollTo: scrollTo } = live.current;
      const onThumb = gdScrubOnThumb(y, gdScrubThumbY(top, r));
      start.current = onThumb ? top : gdScrubJumpTop(y, r);
      if (!onThumb) scrollTo(start.current);
      setShown(true);
      setDragging(true);
    },
    /** The finger's travel since the press. */
    move: (dy: number) => {
      if (start.current === null) return;
      const { range: r, onScrollTo: scrollTo } = live.current;
      scrollTo(gdScrubDragTop(start.current, dy, r));
    },
    end: () => {
      start.current = null;
      setDragging(false);
    },
  };
};
