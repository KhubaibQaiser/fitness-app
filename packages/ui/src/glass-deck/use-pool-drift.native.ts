import { useEffect } from 'react';
import {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useReducedMotion } from '../motion/use-reduced-motion';
import { poolTransform, SKY_DRIFT } from './sky-maths';

/**
 * A pool's place and its slow drift (shared design.md section 3): translate and scale only, forever,
 * alternating, `ease-in-out`. `x` and `y` are where the pool's centre stands; `vmax` is one hundredth of
 * the longer screen side (the doc's `vmax`). Reduced motion: the pool stands still at its place.
 */
export const usePoolDrift = (
  pool: keyof typeof SKY_DRIFT,
  x: number,
  y: number,
  radius: number,
  vmax: number,
) => {
  const reduced = useReducedMotion();
  const progress = useSharedValue(0);
  const drift = SKY_DRIFT[pool];
  useEffect(() => {
    if (reduced) {
      progress.value = 0;
      return;
    }
    progress.value = withRepeat(
      withTiming(1, { duration: drift.seconds * 1000, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
  }, [reduced, drift.seconds, progress]);
  return useAnimatedStyle(() => {
    const t = poolTransform(progress.value, drift, x, y, radius, vmax);
    return {
      transform: [{ translateX: t.translateX }, { translateY: t.translateY }, { scale: t.scale }],
    };
  });
};
