'use client';

import { useMemo } from 'react';
import {
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  ReduceMotion,
  type EntryOrExitLayoutType,
} from 'react-native-reanimated';
import { distance, duration, easing } from './tokens';
import { useReducedMotion } from './use-reduced-motion';

type EnterExit = { entering: EntryOrExitLayoutType; exiting: EntryOrExitLayoutType };

/**
 * Native enter and exit for FadeIn and StaggerItem: an 8 px rise and fade in, a faster fade out.
 * Reduced motion: a 120 ms fade with no rise and no delay, so a list fades as one block.
 */
export const useEnterExit = (delay: number): EnterExit => {
  const reduced = useReducedMotion();
  return useMemo((): EnterExit => {
    if (reduced) {
      return {
        entering: FadeIn.duration(duration.reducedFade).reduceMotion(ReduceMotion.Never),
        exiting: FadeOut.duration(duration.reducedFade).reduceMotion(ReduceMotion.Never),
      };
    }
    return {
      entering: FadeInDown.duration(duration.base)
        .delay(delay)
        .easing(Easing.bezier(...easing.standard))
        .withInitialValues({ opacity: 0, translateY: distance.rise }),
      exiting: FadeOut.duration(duration.fast).easing(Easing.bezier(...easing.exit)),
    };
  }, [reduced, delay]);
};
