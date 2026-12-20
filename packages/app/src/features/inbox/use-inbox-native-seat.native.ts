import {
  Easing,
  interpolate,
  interpolateColor,
  ReduceMotion,
  useAnimatedStyle,
  useDerivedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { GD_BEZIER, type GdColors } from '@gymos/ui';
import { inboxSwipeSeat } from './inbox-motion';

/**
 * The seat's look from the pull (shared 9.28): it shows from 28 px of pull and is whole at 56; as it arms it
 * turns from `field` with its edge to `lens` over 140 ms (120 under reduced motion) and pops to 1.16 at 35% of
 * one progress value on the control fallback curve (shared 10.10).
 */
export const useInboxNativeSeat = (
  pull: SharedValue<number>,
  pop: SharedValue<number>,
  c: GdColors,
  reduced: boolean,
) => {
  const armed = useDerivedValue(() =>
    withTiming(inboxSwipeSeat(pull.value).armed ? 1 : 0, {
      duration: reduced ? 120 : 140,
      easing: Easing.bezier(...GD_BEZIER.ease),
      reduceMotion: ReduceMotion.Never,
    }),
  );
  return useAnimatedStyle(() => {
    const seat = inboxSwipeSeat(pull.value);
    return {
      opacity: seat.opacity,
      transform: [{ scale: seat.scale * interpolate(pop.value, [0, 0.35, 1], [1, 1.16, 1]) }],
      backgroundColor: interpolateColor(armed.value, [0, 1], [c.field, c.lens]),
      borderColor: interpolateColor(armed.value, [0, 1], [c.edge, 'rgba(0,0,0,0)']),
    };
  });
};
