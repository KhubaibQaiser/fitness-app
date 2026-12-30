import {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useReducedMotion } from '../motion/use-reduced-motion';
import { flipTransform, hasMoved, isArrival, type Box } from './gd-flip';
import { GD_ARRIVE_FROM_SCALE, GD_BEZIER, GD_MS, GD_SPRINGS } from './gd-motion';

/**
 * Native FLIP: `play(first, last)` with the box before and after the change (from `onLayout` or `measure`).
 * The element jumps back to `first` and springs to `last` on the layout spring (stiffness 260, damping 28);
 * one that was not on screen fades and scales in from .5 over 300 ms `OUT`. Reduced motion: a move is a
 * cut, an arrival a 120 ms linear fade.
 */
export const useGdFlip = () => {
  const reduced = useReducedMotion();
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);
  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateX: x.value }, { translateY: y.value }, { scale: scale.value }],
  }));
  const play = (first: Box, last: Box) => {
    if (isArrival(first)) {
      opacity.set(0);
      opacity.set(
        withTiming(
          1,
          reduced
            ? { duration: GD_MS.reduced, easing: Easing.linear }
            : { duration: GD_MS.arrive, easing: Easing.bezier(...GD_BEZIER.scriptOut) },
        ),
      );
      if (!reduced) {
        scale.set(GD_ARRIVE_FROM_SCALE);
        scale.set(
          withTiming(1, {
            duration: GD_MS.arrive,
            easing: Easing.bezier(...GD_BEZIER.scriptOut),
          }),
        );
      }
      return;
    }
    if (reduced || !hasMoved(first, last)) return;
    const from = flipTransform(first, last);
    x.set(from.x);
    y.set(from.y);
    scale.set(from.scale);
    x.set(withSpring(0, GD_SPRINGS.layout));
    y.set(withSpring(0, GD_SPRINGS.layout));
    scale.set(withSpring(1, GD_SPRINGS.layout));
  };
  return { style, play };
};
