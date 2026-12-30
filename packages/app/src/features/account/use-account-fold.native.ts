import { useEffect } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { GD_MS, GD_SPRINGS } from '@gymos/ui';
import { ACCOUNT_EASE, ACCOUNT_OWN_MOTION } from './account-motion.native';

/**
 * Native: a block that opens its own room (Account 7.3, 7.5; the offline pill, 5.2): the height from 0 to the
 * content's measured height on the layout spring, the opacity over 240 ms on CSS `ease`, so what is below moves instead of
 * jumping. Reduced motion: the height cuts and the opacity fades over 120 ms (7.9). The first paint is a cut.
 * Web: the `grid-template-rows` rule in `account-web-css.ts`.
 */
export const useAccountFold = (open: boolean, reduced: boolean) => {
  const measured = useSharedValue(0);
  const room = useSharedValue(open ? 1 : 0);
  const shown = useSharedValue(open ? 1 : 0);
  useEffect(
    function animateAccountFold() {
      const to = open ? 1 : 0;
      room.value = reduced
        ? to
        : withSpring(to, { ...GD_SPRINGS.layout, reduceMotion: ACCOUNT_OWN_MOTION });
      shown.value = withTiming(to, {
        duration: reduced ? GD_MS.reduced : GD_MS.move,
        easing: reduced ? Easing.linear : ACCOUNT_EASE,
        reduceMotion: ACCOUNT_OWN_MOTION,
      });
    },
    [open, reduced, room, shown],
  );
  const style = useAnimatedStyle(() => ({
    // Before the first measure an open block takes its own height, and a closed one none.
    height: measured.value === 0 ? (room.value > 0 ? undefined : 0) : measured.value * room.value,
    opacity: shown.value,
    overflow: 'hidden',
  }));
  return {
    style,
    onLayout: (e: LayoutChangeEvent) => {
      measured.value = e.nativeEvent.layout.height;
    },
  };
};
