import { useEffect, useEffectEvent } from 'react';
import {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { GD_FORM, GD_MS, GD_SPRINGS, useReducedMotion } from '@gymos/ui';

/** Native: a digit scales from .5 and fades in on the control spring, after `delayMs` (9.13). Reduced motion: a 120 ms fade, no scale. */
export const useGdDigitArrive = (arrive: boolean, delayMs: number) => {
  const reduced = useReducedMotion();
  const progress = useSharedValue(arrive ? 0 : 1);
  const animateArrival = useEffectEvent(() => {
    if (!arrive) return;
    progress.value = reduced
      ? withTiming(1, { duration: GD_MS.reduced, easing: Easing.linear })
      : withDelay(delayMs, withSpring(1, GD_SPRINGS.control));
  });
  // The entrance belongs to this mount, even when the preference or delay changes underneath it.
  useEffect(function animateNativeDigitOnMount() {
    animateArrival();
  }, []);
  return useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, progress.value)),
    transform: [
      {
        scale: reduced
          ? 1
          : GD_FORM.cells.digitFromScale + (1 - GD_FORM.cells.digitFromScale) * progress.value,
      },
    ],
  }));
};
