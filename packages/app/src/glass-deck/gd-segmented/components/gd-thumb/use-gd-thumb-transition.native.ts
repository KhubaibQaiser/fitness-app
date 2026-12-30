import { useEffect } from 'react';
import { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { GD_SPRINGS, useReducedMotion, type ThumbPlace } from '@gymos/ui';

/**
 * Native: the thumb's size and offset on the control spring (9.1: `withSpring({stiffness: 380, damping: 32})`).
 * `jump` (first layout, resize) and reduced motion set the values without a spring.
 */
export const useGdThumbTransition = (place: ThumbPlace, jump: boolean) => {
  const reduced = useReducedMotion();
  const x = useSharedValue(place.x);
  const y = useSharedValue(place.y);
  const width = useSharedValue(place.width);
  const height = useSharedValue(place.height);
  useEffect(() => {
    const to = (v: { value: number }, target: number) => {
      v.value = jump || reduced ? target : withSpring(target, GD_SPRINGS.control);
    };
    to(x, place.x);
    to(y, place.y);
    to(width, place.width);
    to(height, place.height);
  }, [place.x, place.y, place.width, place.height, jump, reduced, x, y, width, height]);
  return useAnimatedStyle(() => ({
    width: width.value,
    height: height.value,
    transform: [{ translateX: x.value }, { translateY: y.value }],
  }));
};
