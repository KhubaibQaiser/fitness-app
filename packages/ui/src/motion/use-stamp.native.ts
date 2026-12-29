'use client';

import { useEffect, useEffectEvent } from 'react';
import {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { duration, easing } from './tokens';
import { useReducedMotion } from './use-reduced-motion';

const ink = Easing.bezier(...easing.ink);

/** The stamp's keyframes on the UI thread: 60% to land at 0.96, 40% to settle, opacity by 30%. */
export const useStamp = () => {
  const reduced = useReducedMotion();
  const scale = useSharedValue(reduced ? 1 : 1.15);
  const rotate = useSharedValue(reduced ? 0 : -4);
  const opacity = useSharedValue(0);

  const startStamp = useEffectEvent(() => {
    if (reduced) {
      opacity.value = withTiming(1, {
        duration: duration.reducedFade,
        reduceMotion: ReduceMotion.Never,
      });
      return;
    }
    scale.value = withSequence(
      withTiming(0.96, { duration: duration.stamp * 0.6, easing: ink }),
      withTiming(1, { duration: duration.stamp * 0.4, easing: ink }),
    );
    rotate.value = withTiming(0, { duration: duration.stamp, easing: ink });
    opacity.value = withTiming(1, { duration: duration.stamp * 0.3, easing: ink });
  });

  useEffect(function playStampOnMount() {
    startStamp();
  }, []);

  return useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }, { rotate: `${rotate.value}deg` }],
  }));
};
