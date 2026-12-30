'use client';

import { useEffect, useRef, type ComponentRef } from 'react';
import type { View } from 'react-native';
import { haptic } from '@gymos/platform';
import { cssBezier, GD_FORM, gdAnimate, gdShakeFrames, useReducedMotion } from '@gymos/ui';

/**
 * Web: one shake each time `trigger` rises (9.15): `translateX` 0, -6, 5, -3, 2, 0 px over 360 ms, the curve on
 * each step. Never under reduced motion. The system "error" haptic goes with it (a no-op on the web).
 */
export const useGdShake = (trigger: number) => {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const reduced = useReducedMotion();
  const seen = useRef(trigger);
  useEffect(
    function shakeOnTriggerRise() {
      // A rise shakes; a fall (the screen resetting the count) only resets what was seen.
      const rose = trigger > seen.current;
      seen.current = trigger;
      if (!rose) return;
      haptic('error');
      const frames = gdShakeFrames(reduced);
      const el: unknown = ref.current;
      if (frames === null || !(el instanceof Element)) return;
      void gdAnimate(
        el,
        frames.map((f) => ({ transform: `translateX(${f.translateX}px)` })),
        { dur: GD_FORM.shake.ms, ease: cssBezier(GD_FORM.shake.bezier) },
        { reduced: false },
      );
    },
    [trigger, reduced],
  );
  return ref;
};
