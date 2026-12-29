'use client';

import { useEffect, useEffectEvent } from 'react';
import {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { duration, easing } from './tokens';
import { useReducedMotion } from './use-reduced-motion';

/** The cover's scaleX and the content's fade, both on the UI thread. Plays once per mount. */
export const useReveal = () => {
  const reduced = useReducedMotion();
  const cover = useSharedValue(reduced ? 0 : 1);
  const content = useSharedValue(reduced ? 0 : 1);

  const startReveal = useEffectEvent(() => {
    if (reduced) {
      content.value = withTiming(1, {
        duration: duration.reducedFade,
        reduceMotion: ReduceMotion.Never,
      });
      return;
    }
    cover.value = withTiming(0, {
      duration: duration.slow,
      easing: Easing.bezier(...easing.emphasized),
    });
  });

  // Changes to Reduce Motion do not replay the reveal.
  useEffect(function playRevealOnMount() {
    startReveal();
  }, []);

  const coverStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: cover.value }] }));
  const contentStyle = useAnimatedStyle(() => ({ opacity: content.value }));
  return { coverStyle, contentStyle };
};
