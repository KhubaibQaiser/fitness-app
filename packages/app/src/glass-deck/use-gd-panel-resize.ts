'use client';

import { useLayoutEffect, useRef, type ComponentRef, type RefObject } from 'react';
import type { View } from 'react-native';
import {
  gdPanelCarry,
  gdPanelResize,
  gdSpringCurve,
  gdSpringEasing,
  useReducedMotion,
} from '@gymos/ui';

/** The panel at rest: its height (`offsetHeight`, as the prototype reads it: no transform in it), its top edge, and its content's height. */
type Box = { h: number; t: number; c: number };

/**
 * Web: the resize rule of 9.10. Any change to what the panel holds resizes it on the layout spring (492 ms):
 * from the old height, the top edge carried, to the new. How far it is carried is `gdPanelCarry`: the whole
 * move of the top for a change inside one content; for a change of content only what the layout does not move
 * by itself as the height animates (measured by giving the panel its old height for a moment), so a centred
 * panel grows evenly from its middle and no edge ever jumps. A `ResizeObserver` on the content tells
 * when it changed; the box before the change is the one kept from the last settle, or the in-flight one if an
 * animation was running. No animation if neither changed, before the screen is ready, or under reduced motion.
 *
 * The observer is set up in a layout effect, so the "from" box is taken before the first paint of new content.
 * While the screen is not ready the box is re-read on every change and again the moment it turns ready, so an
 * entrance that moves or scales the panel does not leave a wrong first box. A scroll or resize of the page
 * refreshes only the panel's top, and not while a content change is waiting for the observer.
 */
export const useGdPanelResize = (
  panel: RefObject<ComponentRef<typeof View> | null>,
  content: RefObject<ComponentRef<typeof View> | null>,
  contentKey: string,
  ready: boolean,
) => {
  const reduced = useReducedMotion();
  const last = useRef<Box | null>(null);
  const wasReady = useRef(false);
  const running = useRef<Animation | null>(null);
  const lastKey = useRef(contentKey);
  const exchanged = useRef(false);
  useLayoutEffect(() => {
    // The next change the observer reports is the new content arriving.
    if (lastKey.current !== contentKey) exchanged.current = true;
    lastKey.current = contentKey;
    const el = panel.current as unknown;
    const inner = content.current as unknown;
    if (!(el instanceof HTMLElement) || !(inner instanceof HTMLElement)) return;
    const rest = (): Box => ({
      h: el.offsetHeight,
      t: el.getBoundingClientRect().top,
      c: inner.offsetHeight,
    });
    // Kept across a change of content (it is what the new content animates from), except before ready and as it turns ready.
    if (last.current === null || !ready || !wasReady.current) last.current = rest();
    wasReady.current = ready;
    const observer = new ResizeObserver(() => {
      const wasRunning = running.current !== null;
      const now = rest();
      running.current?.cancel();
      running.current = null;
      const next = rest();
      const from = wasRunning ? now : (last.current ?? next);
      last.current = next;
      const exchange = exchanged.current;
      exchanged.current = false;
      // Where the new layout puts the top at the old height: read with the height held for a moment.
      const held = el.style.height;
      el.style.height = `${from.h}px`;
      const topAtOldHeight = el.getBoundingClientRect().top;
      el.style.height = held;
      const plan = gdPanelResize({
        h0: from.h,
        t0: from.t,
        h1: next.h,
        // The resize animates from `t0 - t1`; the carry is that distance.
        t1: from.t - gdPanelCarry({ exchange, t0: from.t, t1: next.t, topAtOldHeight }),
        ready,
        reduced,
      });
      if (plan === null) return;
      const animation = el.animate(
        [
          { height: `${plan.from.height}px`, transform: `translateY(${plan.from.translateY}px)` },
          { height: `${plan.to.height}px`, transform: 'none' },
        ],
        { duration: gdSpringCurve('layout').durationMs, easing: gdSpringEasing('layout') },
      );
      running.current = animation;
      animation.finished
        .then(() => {
          if (running.current === animation) running.current = null;
        })
        .catch((error: unknown) => {
          // A cancelled animation (the next change replaced it) rejects with AbortError: the normal case.
          if (!(error instanceof DOMException && error.name === 'AbortError')) throw error;
        });
    });
    observer.observe(inner);
    // The page moving the panel (scroll, resize) is not a content change: keep the resting top fresh, unless
    // the content's height is not the one at the last settle, which means a change the observer has not reported yet.
    const refresh = () => {
      const settled = last.current;
      if (running.current !== null || settled?.c !== inner.offsetHeight) return;
      last.current = { ...settled, t: el.getBoundingClientRect().top };
    };
    window.addEventListener('scroll', refresh, { capture: true, passive: true });
    window.addEventListener('resize', refresh, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', refresh, { capture: true });
      window.removeEventListener('resize', refresh);
    };
  }, [panel, content, contentKey, ready, reduced]);
};
