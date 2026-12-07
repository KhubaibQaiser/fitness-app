import { useEffect } from 'react';
import { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { GD_BEZIER, GD_MS } from '@gymos/ui';

/**
 * Native: a view that fades in once as it mounts, over 240 ms on CSS `ease` (the web's `fade`). Reduced
 * motion: it shows at once (O236). Web: `use-fade-in.ts`.
 */
export const useFadeIn = (reduced: boolean) => {
  const opacity = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    opacity.value = withTiming(1, {
      duration: GD_MS.move,
      easing: Easing.bezier(...GD_BEZIER.ease),
    });
  }, [opacity]);
  return useAnimatedStyle(() => ({ opacity: opacity.value }));
};
