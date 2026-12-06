'use client';

import { useEffect, useRef, type ComponentRef } from 'react';
import type { View } from 'react-native';
import { gdAnimate, gdSpringCurve, gdSpringEasing, useReducedMotion } from '@gymos/ui';

/**
 * Web: fades an element in and moves it from `from` to its place on the layout spring, as one Web Animation
 * carrying both (9.3, 10.5). Reduced motion: a 120 ms fade, no delay. Runs once, when the element mounts.
 */
export const useGdSpringEnter = (from: { x: number; y: number }, delayMs: number) => {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const reduced = useReducedMotion();
  const played = useRef(false);
  useEffect(() => {
    const el = ref.current as unknown;
    if (played.current || !(el instanceof Element)) return;
    played.current = true;
    void gdAnimate(
      el,
      [
        { opacity: 0, transform: `translate(${from.x}px,${from.y}px)` },
        { opacity: 1, transform: 'none' },
      ],
      { dur: gdSpringCurve('layout').durationMs, ease: gdSpringEasing('layout'), delay: delayMs },
      { reduced },
    );
  }, [from.x, from.y, delayMs, reduced]);
  return ref;
};
