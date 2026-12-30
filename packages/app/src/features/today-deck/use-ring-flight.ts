'use client';

import { useLayoutEffect, useRef } from 'react';
import { cssBezier, GD_BEZIER, gdSpringCurve, gdSpringEasing } from '@gymos/ui';
import type { ViewHandle } from './today-view-handle';
import type { RingAt } from './use-deck-state';

/** The ring's text is hidden for the first 70% of the flight, then fades in (design.md 4.3, 5.1, 5.8). */
export const RING_TEXT_KEYFRAMES = [{ opacity: 0 }, { opacity: 0, offset: 0.7 }, { opacity: 1 }];

/**
 * Web: the week ring moves between the header and the stage (design.md 5.8, O224) as one flight: the ring
 * is measured where it was and where it lands, and flies the difference on the layout spring (FLIP). The
 * text that travels with it (`text`) is hidden for the first 70% of the flight. `onLanded` runs when it
 * lands, at once when there is no flight.
 */
export const useRingFlight = (ring: RingAt, reduced: boolean, onLanded: () => void) => {
  const el = useRef<ViewHandle>(null);
  const text = useRef<ViewHandle>(null);
  const last = useRef<DOMRect | null>(null);
  const played = useRef(-1);
  const landed = useRef(onLanded);
  useLayoutEffect(
    function syncRingLandingCallback() {
      landed.current = onLanded;
    },
    [onLanded],
  );

  // Every commit: the ring's rect is kept, so a move knows where it came from.
  useLayoutEffect(function measureAndPlayRingFlight() {
    const node = el.current;
    if (!(node instanceof HTMLElement)) return;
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
    const duration = gdSpringCurve('layout').durationMs;
    const label = text.current;
    if (label instanceof HTMLElement)
      label.animate(RING_TEXT_KEYFRAMES, {
        duration,
        easing: cssBezier(GD_BEZIER.scriptOut),
      });
    node.style.transformOrigin = '0 0';
    node
      .animate([{ transform: `translate(${dx}px,${dy}px) scale(${s})` }, { transform: 'none' }], {
        duration,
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

  return { el, text };
};
