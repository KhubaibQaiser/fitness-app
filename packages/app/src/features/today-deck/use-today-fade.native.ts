import { useEffect } from 'react';
import { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { GD_BEZIER, GD_MS } from '@gymos/ui';

type Curve = readonly [number, number, number, number];

/**
 * Native: an opacity that moves to `to` the way the web's transition does: 240 ms on CSS `ease` by
 * default, 120 ms `linear` under reduced motion (shared 10.6). The first value is set, not animated.
 */
export const useTodayFade = (
  to: number,
  reduced: boolean,
  ms: number = GD_MS.move,
  curve: Curve | 'linear' = GD_BEZIER.ease,
) => {
  const opacity = useSharedValue(to);
  useEffect(() => {
    opacity.value = withTiming(to, {
      duration: reduced ? GD_MS.reduced : ms,
      easing: reduced || curve === 'linear' ? Easing.linear : Easing.bezier(...curve),
    });
  }, [to, reduced, ms, curve, opacity]);
  return useAnimatedStyle(() => ({ opacity: opacity.value }));
};
