'use client';

import { useCallback, useLayoutEffect, useRef } from 'react';
import { cssBezier, GD_BEZIER, gdSpringCurve, gdSpringEasing } from '@gymos/ui';
import { handoffOnClock } from '../handoff/handoff-motion';
import { HANDOFF } from '../handoff/handoff-spec';
import { handoffStore } from '../handoff/handoff-store';
import {
  riseDelay,
  TOKEN_APPEAR,
  TOKEN_MOTION,
  TOKEN_RISE,
  tokenMoves,
  type TokenSpot as Spot,
} from './today-token-moves';

/**
 * Web: the token row's motion (design.md 5.1, 5.3). On each entrance the tokens rise in, staggered; on a
 * filter change each kept token slides from its old place on the layout spring (FLIP) and a new one grows
 * in. `register(id)` is the ref of a token's box. Reduced motion: nothing moves.
 */
export const useTokenMotion = (
  entrance: number,
  filter: string,
  order: readonly string[],
  reduced: boolean,
) => {
  const els = useRef(new Map<string, HTMLElement>());
  const last = useRef(new Map<string, Spot>());
  const seen = useRef({ entrance: 0, filter });

  useLayoutEffect(function animateMeasuredTokens() {
    const now = new Map<string, Spot>();
    for (const [id, el] of els.current) {
      const r = el.getBoundingClientRect();
      if (r.width > 0) now.set(id, { x: r.left, y: r.top });
    }
    const before = last.current;
    last.current = now;
    const prev = seen.current;
    seen.current = { entrance, filter };
    if (reduced) return;
    const layout = {
      duration: gdSpringCurve('layout').durationMs,
      easing: gdSpringEasing('layout'),
    };
    if (entrance !== prev.entrance && entrance > 0) {
      // Under the panel arriving from sign-in the tokens start 160 ms into the hand-off, on its clock, and
      // the current client's ring arrives with the first of them (auth design.md 7.9).
      const under = handoffStore.under();
      const base = under ? HANDOFF.tokensAt : 0;
      const rise = (el: Element, frames: Keyframe[], delay: number) => {
        const run = el.animate(frames, { ...layout, delay, fill: 'backwards' });
        if (under) handoffOnClock(run);
      };
      for (const [id, el] of els.current) rise(el, TOKEN_RISE, base + riseDelay(order, id));
      const ring = els.current.values().next().value?.parentElement?.firstElementChild;
      if (under && ring?.getAttribute('aria-hidden') === 'true')
        rise(ring, [{ opacity: 0, offset: 0 }], base);
      return;
    }
    if (filter === prev.filter) return;
    for (const m of tokenMoves(before, now)) {
      const el = els.current.get(m.id);
      if (el === undefined || m.kind === 'stay') continue;
      if (m.kind === 'appear')
        el.animate(TOKEN_APPEAR, {
          duration: TOKEN_MOTION.appearMs,
          easing: cssBezier(GD_BEZIER.out),
        });
      else
        el.animate(
          [{ transform: `translate(${m.dx}px,${m.dy}px)` }, { transform: 'none' }],
          layout,
        );
    }
  });

  // One ref callback per id for the screen's life: a new one each render would make React detach and
  // re-attach every row's ref on every render, and would break the rows' memo.
  const refs = useRef(new Map<string, (node: unknown) => void>());
  return useCallback((id: string) => {
    const known = refs.current.get(id);
    if (known !== undefined) return known;
    const ref = (node: unknown) => {
      if (node instanceof HTMLElement) els.current.set(id, node);
      else els.current.delete(id);
    };
    refs.current.set(id, ref);
    return ref;
  }, []);
};
