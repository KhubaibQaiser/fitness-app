import { useEffect } from 'react';
import {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { GD_MS, GD_SPRINGS } from '@gymos/ui';
import { ACCOUNT_OWN_MOTION } from './account-motion.native';

const RISE_PX = 12;
const STAGGER_MS = 40;

/**
 * Native: one block's part of Account's entrance (7.1, shared 10.11 "rise"; design 15): when `rising` turns
 * true it drops to 12 px down and clear, then rises and fades in on the layout spring, `index × 40` ms after the
 * first block, hidden while it waits. Reduced motion: a 120 ms fade, no rise (7.9). Web: `use-account-motion.ts`.
 */
export const useAccountRise = (index: number, rising: boolean, reduced: boolean) => {
  const t = useSharedValue(1);
  useEffect(
    function playAccountBlockRise() {
      if (!rising) return;
      const own = ACCOUNT_OWN_MOTION;
      t.value = withSequence(
        own,
        withTiming(0, { duration: 0, reduceMotion: own }),
        reduced
          ? withTiming(1, { duration: GD_MS.reduced, easing: Easing.linear, reduceMotion: own })
          : withDelay(
              index * STAGGER_MS,
              withSpring(1, { ...GD_SPRINGS.layout, reduceMotion: own }),
              own,
            ),
      );
    },
    [index, rising, reduced, t],
  );
  return useAnimatedStyle(() => ({
    opacity: t.value,
    transform: [{ translateY: reduced ? 0 : RISE_PX * (1 - t.value) }],
  }));
};
