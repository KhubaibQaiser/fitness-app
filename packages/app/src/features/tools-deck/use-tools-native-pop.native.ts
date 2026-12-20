import { useEffect, useRef } from 'react';
import {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { GD_BEZIER, GD_MS } from '@gymos/ui';

const UP_MS = Math.round(GD_MS.release * 0.35);
/** The app picks the reduced motion itself (10.6), so Reanimated must not cut it again. */
const OWN = ReduceMotion.Never;
/**
 * Web's `.pop` is CSS keyframes on the control curve, so each segment runs the whole curve (shared 10.10, the
 * first kind); `controlFallback` is 10.1's stand-in for the curve.
 */
const CONTROL = Easing.bezier(...GD_BEZIER.controlFallback);

/**
 * Native: an icon's one pop when its key changes (Tools' `.pop`: to 1.16 at 35% of 420 ms, then back). Not on
 * the first draw, and not under reduced motion (7.8).
 */
export const useToolsNativePop = (key: string | null, reduced: boolean) => {
  const scale = useSharedValue(1);
  const last = useRef(key);
  useEffect(() => {
    const before = last.current;
    last.current = key;
    if (key === null || key === before || reduced) return;
    scale.value = withSequence(
      OWN,
      withTiming(1.16, { duration: UP_MS, easing: CONTROL, reduceMotion: OWN }),
      withTiming(1, { duration: GD_MS.release - UP_MS, easing: CONTROL, reduceMotion: OWN }),
    );
  }, [key, reduced, scale]);
  return useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
};
