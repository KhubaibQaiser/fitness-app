import { useEffect } from 'react';
import {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { GD_BEZIER, GD_MS, GD_SEARCH, GD_SPRINGS } from '@gymos/ui';

/**
 * Native clear button motion (9.17): opacity over 240 ms on `ease`, scale .6 to 1 on the control spring.
 * Reduced motion: opacity over 120 ms and no scale.
 */
export const useGdSearchClear = (shown: boolean, reduced: boolean) => {
  const { fadeMs, hiddenScale } = GD_SEARCH.clear;
  const opacity = useSharedValue(shown ? 1 : 0);
  const scale = useSharedValue(shown ? 1 : hiddenScale);
  useEffect(
    function animateSearchClearVisibility() {
      opacity.value = withTiming(shown ? 1 : 0, {
        duration: reduced ? GD_MS.reduced : fadeMs,
        easing: reduced ? Easing.linear : Easing.bezier(...GD_BEZIER.ease),
      });
      const to = shown ? 1 : hiddenScale;
      scale.value = reduced ? 1 : withSpring(to, GD_SPRINGS.control);
    },
    [shown, reduced, fadeMs, hiddenScale, opacity, scale],
  );
  return useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ scale: scale.value }] }));
};
