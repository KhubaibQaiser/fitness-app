'use client';

import { useMemo } from 'react';
import { Easing, FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { duration, easing } from './tokens';
import { useReducedMotion } from './use-reduced-motion';

/** Content in over 220 ms, skeleton out over 140 ms; both 120 ms under reduced motion. No travel. */
export const useCrossfadeTransitions = () => {
  const reduced = useReducedMotion();
  return useMemo(() => {
    const curve = Easing.bezier(...easing.standard);
    return {
      entering: FadeIn.duration(reduced ? duration.reducedFade : duration.base)
        .easing(curve)
        .reduceMotion(ReduceMotion.Never),
      exiting: FadeOut.duration(reduced ? duration.reducedFade : duration.fast)
        .easing(curve)
        .reduceMotion(ReduceMotion.Never),
    };
  }, [reduced]);
};
