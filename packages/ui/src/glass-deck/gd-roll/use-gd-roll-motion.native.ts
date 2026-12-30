import { useLayoutEffect, useRef } from 'react';
import { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useReducedMotion } from '../../motion/use-reduced-motion';
import { GD_BEZIER, GD_MS } from '../gd-motion';
import { rollTravelPx, type RollDir } from './gd-roll-maths';

/**
 * Native roll (10.4): the old figure leaves 80% of the line height in 200 ms `IN` while fading out, the new
 * one arrives from the other side in 260 ms `OUT`. Reduced motion: opacity only, 120 ms linear.
 * Starts when `count` changes and `rolling` (there is something to roll from).
 */
export const useGdRollMotion = (
  count: number,
  rolling: boolean,
  dir: RollDir,
  lineHeight: number,
) => {
  const reduced = useReducedMotion();
  const out = useSharedValue(1);
  const arrive = useSharedValue(1);
  const played = useRef(count);
  const travel = reduced ? { out: 0, in: 0 } : rollTravelPx(dir, lineHeight);
  useLayoutEffect(
    function playFigureRoll() {
      if (played.current === count) return;
      played.current = count;
      if (!rolling) return;
      out.value = 0;
      arrive.value = 0;
      out.value = withTiming(
        1,
        reduced
          ? { duration: GD_MS.reduced, easing: Easing.linear }
          : { duration: GD_MS.rollOut, easing: Easing.bezier(...GD_BEZIER.scriptIn) },
      );
      arrive.value = withTiming(
        1,
        reduced
          ? { duration: GD_MS.reduced, easing: Easing.linear }
          : { duration: GD_MS.rollIn, easing: Easing.bezier(...GD_BEZIER.scriptOut) },
      );
    },
    [count, rolling, reduced, out, arrive],
  );
  const oldStyle = useAnimatedStyle(() => ({
    opacity: 1 - out.value,
    transform: [{ translateY: travel.out * out.value }],
  }));
  const newStyle = useAnimatedStyle(() => ({
    opacity: arrive.value,
    transform: [{ translateY: travel.in * (1 - arrive.value) }],
  }));
  return { oldStyle, newStyle };
};
