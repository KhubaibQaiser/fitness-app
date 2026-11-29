'use client';

import { useEffect } from 'react';
import {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { highlight } from './tokens';

/**
 * Flashes the wash on each `trigger` change, then fades it out over 900 ms. Colour only, so it
 * runs under Reduce Motion on purpose (Reanimated would otherwise skip it).
 */
export const useHighlightWash = (trigger: string, active: boolean) => {
  const opacity = useSharedValue(0);
  useEffect(() => {
    if (!active) return;
    opacity.value = withSequence(
      withTiming(1, { duration: 0, reduceMotion: ReduceMotion.Never }),
      withTiming(0, { duration: highlight.duration, reduceMotion: ReduceMotion.Never }),
    );
  }, [trigger, active, opacity]);
  return useAnimatedStyle(() => ({ opacity: opacity.value }));
};
