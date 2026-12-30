import {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useReducedMotion } from '../motion/use-reduced-motion';
import { GD_BEZIER, GD_MS, GD_SPRINGS } from './gd-motion';
import { gdPressLook } from './gd-press';

/**
 * Native press (10.3): pass `style` to an `Animated` view and the handlers to its `Pressable`. Scale .96 in
 * 80 ms `ease-out`, back on the control spring (stiffness 380, damping 32, mass 1). Reduced motion dims to
 * opacity .8 over 120 ms and never scales.
 */
export const useGdPress = () => {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);
  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));
  const go = (pressed: boolean) => {
    const look = gdPressLook(pressed, reduced);
    if (reduced) {
      opacity.set(withTiming(look.opacity, { duration: GD_MS.reduced }));
    } else if (pressed) {
      scale.set(
        withTiming(look.scale, {
          duration: GD_MS.press,
          easing: Easing.bezier(...GD_BEZIER.easeOut),
        }),
      );
    } else {
      scale.set(withSpring(look.scale, GD_SPRINGS.control));
    }
  };
  return { style, onPressIn: () => go(true), onPressOut: () => go(false) };
};
