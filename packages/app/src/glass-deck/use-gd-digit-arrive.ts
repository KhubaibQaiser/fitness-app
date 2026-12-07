'use client';

import { useEffect, useRef, type ComponentRef } from 'react';
import type { View } from 'react-native';
import { GD_FORM, gdAnimate, gdSpringCurve, gdSpringEasing, useReducedMotion } from '@gymos/ui';

/** Web: a digit scales from .5 and fades in on the control spring (416 ms) when it mounts, after `delayMs` (9.13). Reduced motion: a 120 ms fade. */
export const useGdDigitArrive = (arrive: boolean, delayMs: number) => {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const el = ref.current as unknown;
    if (!arrive || !(el instanceof Element)) return;
    void gdAnimate(
      el,
      [
        { transform: `scale(${GD_FORM.cells.digitFromScale})`, opacity: 0 },
        { transform: 'none', opacity: 1 },
      ],
      { dur: gdSpringCurve('control').durationMs, ease: gdSpringEasing('control'), delay: delayMs },
      { reduced },
    );
    // Plays when the digit mounts; a later Reduce Motion change does not replay it.
  }, []);
  return ref;
};
