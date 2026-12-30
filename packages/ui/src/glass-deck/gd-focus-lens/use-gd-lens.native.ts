import { useEffect } from 'react';
import {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useReducedMotion } from '../../motion/use-reduced-motion';
import { gdRowHeight } from '../gd-list-logic';
import { GD_BEZIER, GD_MS, GD_SPRINGS } from '../gd-motion';
import type { GdFocusLensProps } from './gd-focus-lens-props';
import { useGdLensMove } from './use-gd-lens-move';

/**
 * Native lens motion (9.16): one shared `translateY` with the control spring (stiffness 380, damping 32), set
 * without animation for a far jump or a first appearance; opacity over 240 ms. Reduced motion cuts, fades 120 ms.
 */
export const useGdLens = ({ index, layout, viewportHeight }: GdFocusLensProps) => {
  const reduced = useReducedMotion();
  const move = useGdLensMove(index, layout, viewportHeight);
  const y = useSharedValue((index ?? 0) * gdRowHeight(layout));
  const opacity = useSharedValue(index === null ? 0 : 1);
  useEffect(
    function animateFocusLens() {
      if (index !== null) {
        const to = index * gdRowHeight(layout);
        y.value = move === 'spring' && !reduced ? withSpring(to, GD_SPRINGS.control) : to;
      }
      opacity.value = withTiming(index === null ? 0 : 1, {
        duration: reduced ? GD_MS.reduced : GD_MS.move,
        easing: reduced ? Easing.linear : Easing.bezier(...GD_BEZIER.ease),
      });
    },
    [index, layout, move, reduced, y, opacity],
  );
  return useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ translateY: y.value }] }));
};
