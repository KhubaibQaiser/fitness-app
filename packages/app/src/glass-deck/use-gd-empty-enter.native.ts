import { useEffect } from 'react';
import { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { GD_BEZIER, GD_EMPTY_NOTE, GD_MS, useReducedMotion } from '@gymos/ui';

/**
 * Native: the empty note arrives (9.7): opacity over 240 ms, scale .96 to 1 over 440 ms with
 * `Easing.bezier(.3, 1.4, .5, 1)`, the doc's exact reproduction of the card curve. Reduced motion: a 120 ms
 * linear fade, no scale.
 */
export const useGdEmptyEnter = () => {
  const reduced = useReducedMotion();
  const opacity = useSharedValue(0);
  const scale = useSharedValue(reduced ? 1 : GD_EMPTY_NOTE.scaleFrom);
  useEffect(
    function animateNativeEmptyNoteArrival() {
      opacity.value = withTiming(
        1,
        reduced
          ? { duration: GD_MS.reduced, easing: Easing.linear }
          : { duration: GD_MS.move, easing: Easing.bezier(...GD_BEZIER.ease) },
      );
      scale.value = reduced
        ? 1
        : withTiming(1, { duration: GD_MS.card, easing: Easing.bezier(...GD_BEZIER.card) });
    },
    [reduced, opacity, scale],
  );
  return useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ scale: scale.value }] }));
};
