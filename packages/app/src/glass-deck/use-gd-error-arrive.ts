'use client';

import { useEffect, useRef, type ComponentRef } from 'react';
import type { View } from 'react-native';
import { cssBezier, GD_FORM, gdAnimate, useReducedMotion } from '@gymos/ui';

/** Web: the error line fades in and drops from -4 px over 240 ms `OUT` when it mounts (9.11, 10.8); reduced motion: a 120 ms fade. */
export const useGdErrorArrive = () => {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const el = ref.current as unknown;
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
    // Plays when the line mounts; a later Reduce Motion change does not replay it.
  }, []);
  return ref;
};
