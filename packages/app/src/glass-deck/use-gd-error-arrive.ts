'use client';

import { useEffect, useEffectEvent, useRef, type ComponentRef } from 'react';
import type { View } from 'react-native';
import { cssBezier, GD_FORM, gdAnimate, useReducedMotion } from '@gymos/ui';

/**
 * Web: the error line fades in and drops from -4 px over 240 ms `OUT` each time it appears (9.11, 10.8);
 * reduced motion: a 120 ms fade. The message component is always mounted, so the effect is keyed on whether
 * an error is shown: it plays when one appears, not on a keystroke or a change of its words.
 */
export const useGdErrorArrive = (present: boolean) => {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const reduced = useReducedMotion();
  const animateArrival = useEffectEvent(() => {
    const el = ref.current;
    if (!(el instanceof Element)) return;
    const { arriveFromY, arriveMs, arriveBezier } = GD_FORM.field.error;
    void gdAnimate(
      el,
      [
        { opacity: 0, transform: `translateY(${arriveFromY}px)` },
        { opacity: 1, transform: 'none' },
      ],
      { dur: arriveMs, ease: cssBezier(arriveBezier) },
      { reduced },
    );
  });
  // A later Reduce Motion change does not replay it.
  useEffect(
    function animateNewFieldError() {
      if (present) animateArrival();
    },
    [present],
  );
  return ref;
};
