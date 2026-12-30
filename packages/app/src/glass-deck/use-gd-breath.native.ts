import { useEffect } from 'react';
import {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { GD_SKELETON, useReducedMotion } from '@gymos/ui';

/** Native: the breath (9.8): opacity to .35 and back, 1.3 s `ease-in-out`, alternating, forever. Reduced motion: still. */
export const useGdBreath = () => {
  const reduced = useReducedMotion();
  const opacity = useSharedValue(1);
  useEffect(
    function cycleNativeSkeletonOpacity() {
      if (reduced) {
        opacity.value = 1;
        return undefined;
      }
      opacity.value = withRepeat(
        withTiming(GD_SKELETON.breathOpacity, {
          duration: GD_SKELETON.breathMs,
          easing: Easing.inOut(Easing.ease),
        }),
        -1,
        true,
      );
      return () => cancelAnimation(opacity);
    },
    [reduced, opacity],
  );
  return useAnimatedStyle(() => ({ opacity: opacity.value }));
};
