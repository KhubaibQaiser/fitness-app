'use client';

import { useEffect, useEffectEvent, useMemo } from 'react';
import {
  Easing,
  ReduceMotion,
  useAnimatedProps,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { pathLength } from './path-length';
import { duration, easing } from './tokens';
import type { DrawPathTiming } from './types';
import { useReducedMotion } from './use-reduced-motion';

/**
 * Draws the stroke on the UI thread, so a heavy JS task can't stall it. Reduced motion: the finished
 * stroke fades in over 120 ms. `animate` false renders it finished. Plays once per mount; remount
 * to replay.
 */
export const useDrawPath = (d: string, animate: boolean, timing?: DrawPathTiming) => {
  const reduced = useReducedMotion();
  const length = useMemo(() => pathLength(d), [d]);
  const drawn = useSharedValue(animate && !reduced ? 0 : 1);
  const opacity = useSharedValue(animate && reduced ? 0 : 1);

  const startDrawPath = useEffectEvent(() => {
    if (!animate) return;
    if (reduced) {
      opacity.value = withTiming(1, {
        duration: duration.reducedFade,
        reduceMotion: ReduceMotion.Never,
      });
      return;
    }
    drawn.value = withDelay(
      timing?.delayMs ?? 0,
      withTiming(1, {
        duration: timing?.ms ?? duration.draw,
        easing: Easing.bezier(...(timing?.bezier ?? easing.ink)),
      }),
    );
  });

  // Changes to animation options or Reduce Motion do not replay the draw.
  useEffect(function playDrawPathOnMount() {
    startDrawPath();
  }, []);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: length * (1 - drawn.value),
    strokeOpacity: opacity.value,
  }));
  return { length, animatedProps };
};
