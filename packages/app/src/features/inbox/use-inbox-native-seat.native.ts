import {
  Easing,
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
 * turns from `field` with its edge to `lens`, and its check from `ink` to `on-lens`, over 140 ms (120 under
 * reduced motion); it pops as it arms (`pop` is its scale, a `withSequence`, shared 10.10).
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
  const seat = useAnimatedStyle(() => {
    const look = inboxSwipeSeat(pull.value);
    return {
      opacity: look.opacity,
      transform: [{ scale: look.scale * pop.value }],
      backgroundColor: interpolateColor(armed.value, [0, 1], [c.field, c.lens]),
      borderColor: interpolateColor(armed.value, [0, 1], [c.edge, 'rgba(0,0,0,0)']),
    };
  });
  // Two checks cross-fade on the armed progress: the kit's icon takes a plain colour.
  const ink = useAnimatedStyle(() => ({ opacity: 1 - armed.value }));
  const onLens = useAnimatedStyle(() => ({ opacity: armed.value }));
  return { seat, ink, onLens };
};
