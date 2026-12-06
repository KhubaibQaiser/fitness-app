'use client';

import { useLayoutEffect, useRef } from 'react';
import { gdSpringCurve, gdSpringEasing } from '@gymos/ui';
import type { ViewHandle } from './today-view-handle';
import type { RingAt } from './use-deck-state';

/**
 * Web: the week ring moves between the header and the stage (design.md 5.8, O224) as one flight: the ring
 * is measured where it was and where it lands, and flies the difference on the layout spring (FLIP).
 * `onLanded` runs when it lands, at once when there is no flight.
 */
export const useRingFlight = (ring: RingAt, reduced: boolean, onLanded: () => void) => {
  const el = useRef<ViewHandle>(null);
  const last = useRef<DOMRect | null>(null);
  const played = useRef(-1);
  const landed = useRef(onLanded);
  landed.current = onLanded;

  // Every commit: the ring's rect is kept, so a move knows where it came from.
  useLayoutEffect(() => {
    const node = el.current as unknown as HTMLElement | null;
    if (node === null) return;
    const now = node.getBoundingClientRect();
    const from = last.current;
    last.current = now;
    if (played.current === ring.n) return;
    played.current = ring.n;
    if (!ring.fly || reduced || from === null || from.width === 0 || now.width === 0) {
      landed.current();
      return;
    }
    const dx = from.left - now.left;
    const dy = from.top - now.top;
    const s = from.width / now.width;
    node.style.transformOrigin = '0 0';
    node
      .animate([{ transform: `translate(${dx}px,${dy}px) scale(${s})` }, { transform: 'none' }], {
        duration: gdSpringCurve('layout').durationMs,
        easing: gdSpringEasing('layout'),
      })
      .finished.then(
        () => landed.current(),
        (error: unknown) => {
          // Replaced by the next flight: that one lands instead.
          if (!(error instanceof DOMException && error.name === 'AbortError')) throw error;
        },
      );
  });

  return el;
};
