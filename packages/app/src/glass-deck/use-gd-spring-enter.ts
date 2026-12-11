'use client';

import { useEffect, useRef, type ComponentRef } from 'react';
import type { View } from 'react-native';
import { gdAnimate, gdSpringCurve, gdSpringEasing, useReducedMotion } from '@gymos/ui';

/**
 * Web: moves (and scales) an element from `from` to its place on the layout spring while its glass (or, with none, the
 * element) fades in, on the same timing (9.3, 10.5). Reduced motion: a 120 ms fade, no delay. Runs once, when the element mounts.
 */
export const useGdSpringEnter = (
  from: { x: number; y: number; scale: number },
  delayMs: number,
) => {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const reduced = useReducedMotion();
  const played = useRef(false);
  useEffect(() => {
    const el = ref.current as unknown;
    if (played.current || !(el instanceof Element)) return;
    played.current = true;
    const timing = {
      dur: gdSpringCurve('layout').durationMs,
      ease: gdSpringEasing('layout'),
      delay: delayMs,
    };
    void gdAnimate(
      el,
      [
        { transform: `translate(${from.x}px,${from.y}px) scale(${from.scale})` },
        { transform: 'none' },
      ],
      timing,
      { reduced },
    );
    // The glass fades itself: opacity on this box, its ancestor, would switch its blur off for the fade.
    void gdAnimate(
      el.querySelector('[data-gd-depth]') ?? el,
      [{ opacity: 0 }, { opacity: 1 }],
      timing,
      { reduced },
    );
  }, [from.x, from.y, from.scale, delayMs, reduced]);
  return ref;
};
