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
 * Flashes the wash each time `washKey` goes up (a marked change), then fades it out over 900 ms.
 * 0 means no change yet. Colour only, so it runs under Reduce Motion on purpose (Reanimated would
 * otherwise skip it).
 */
export const useHighlightWash = (washKey: number) => {
  const opacity = useSharedValue(0);
  useEffect(
    function flashHighlightWash() {
      if (washKey === 0) return;
      opacity.value = withSequence(
        withTiming(1, { duration: 0, reduceMotion: ReduceMotion.Never }),
        withTiming(0, { duration: highlight.duration, reduceMotion: ReduceMotion.Never }),
      );
    },
    [washKey, opacity],
  );
  return useAnimatedStyle(() => ({ opacity: opacity.value }));
};
