import { useEffect } from 'react';
import {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { GD_MS, GD_SPRINGS, useReducedMotion } from '@gymos/ui';

/**
 * Native: the entrance on the layout spring (`withSpring({stiffness: 260, damping: 28})`, after `delayMs`),
 * opacity, offset and scale together (9.3, 10.5). Reduced motion: a 120 ms linear fade, no delay, no move.
 */
export const useGdSpringEnter = (
  from: { x: number; y: number; scale: number },
  delayMs: number,
) => {
  const reduced = useReducedMotion();
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = reduced
      ? withTiming(1, { duration: GD_MS.reduced, easing: Easing.linear })
      : withDelay(delayMs, withSpring(1, GD_SPRINGS.layout));
  }, [delayMs, reduced, progress]);
  return useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [
      { translateX: reduced ? 0 : from.x * (1 - progress.value) },
      { translateY: reduced ? 0 : from.y * (1 - progress.value) },
      { scale: reduced ? 1 : from.scale + (1 - from.scale) * progress.value },
    ],
  }));
};
