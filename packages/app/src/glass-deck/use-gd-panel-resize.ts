'use client';

import { useEffect, useRef, type ComponentRef, type RefObject } from 'react';
import type { View } from 'react-native';
import { gdPanelResize, gdSpringCurve, gdSpringEasing, useReducedMotion } from '@gymos/ui';

type Box = { h: number; t: number };

/**
 * Web: the resize rule of 9.10. Any change to what the panel holds resizes it on the layout spring (492 ms):
 * from the old height, the top edge carried (`t0 - t1`), to the new. A `ResizeObserver` on the content tells
 * when it changed; the box before the change is the one kept from the last settle, or the in-flight one if an
 * animation was running. No animation if neither changed, before the screen is ready, or under reduced motion.
 */
export const useGdPanelResize = (
  panel: RefObject<ComponentRef<typeof View> | null>,
  content: RefObject<ComponentRef<typeof View> | null>,
  contentKey: string,
  ready: boolean,
) => {
  const reduced = useReducedMotion();
  const last = useRef<Box | null>(null);
  const running = useRef<Animation | null>(null);
  useEffect(() => {
    const el = panel.current as unknown;
    const inner = content.current as unknown;
    if (!(el instanceof HTMLElement) || !(inner instanceof HTMLElement)) return;
    const rest = (): Box => {
      const r = el.getBoundingClientRect();
      return { h: r.height, t: r.top };
    };
    // Kept across a change of content: the box before it is what the new content animates from.
    last.current ??= rest();
    const observer = new ResizeObserver(() => {
      const wasRunning = running.current !== null;
      const now = rest();
      running.current?.cancel();
      running.current = null;
      const next = rest();
      const from = wasRunning ? now : (last.current ?? next);
      last.current = next;
      const plan = gdPanelResize({
        h0: from.h,
        t0: from.t,
        h1: next.h,
        t1: next.t,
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
    // The page moving the panel (scroll, resize) is not a content change: keep the resting box fresh.
    const refresh = () => {
      if (running.current === null) last.current = rest();
    };
    window.addEventListener('scroll', refresh, true);
    window.addEventListener('resize', refresh);
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', refresh, true);
      window.removeEventListener('resize', refresh);
    };
  }, [panel, content, contentKey, ready, reduced]);
};
