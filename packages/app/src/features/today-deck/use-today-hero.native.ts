import { useEffect } from 'react';
import {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { GD_BEZIER, GD_MS, GD_SPRINGS } from '@gymos/ui';
import { useTodayFade } from './use-today-fade.native';

/**
 * Native hero motion (design.md 4.3, 5.8 step 3): the veil fades in over 500 ms `linear`; once the ring has
 * landed the line and the button rise 8 px (control spring) and fade in (240 ms). Reduced motion fades only.
 */
export const useTodayHero = (veil: boolean, landed: boolean, reduced: boolean) => {
  const rise = useSharedValue(landed ? 1 : 0);
  const y = useSharedValue(landed ? 0 : 8);
  useEffect(() => {
    rise.value = withTiming(landed ? 1 : 0, {
      duration: reduced ? GD_MS.reduced : GD_MS.move,
      easing: reduced ? Easing.linear : Easing.bezier(...GD_BEZIER.ease),
    });
    y.value = reduced ? 0 : withSpring(landed ? 0 : 8, GD_SPRINGS.control);
  }, [landed, reduced, rise, y]);
  return {
    veil: useTodayFade(veil ? 1 : 0, reduced, 500, 'linear'),
    rise: useAnimatedStyle(() => ({ opacity: rise.value, transform: [{ translateY: y.value }] })),
  };
};
