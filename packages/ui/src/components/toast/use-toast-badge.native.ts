import { useEffect } from 'react';
import {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { GD_MS, GD_SPRINGS } from '../../glass-deck/gd-motion';
import { useReducedMotion } from '../../motion/use-reduced-motion';
import { TOAST_MOTION } from '../toast-layout';

export const useToastBadge = () => {
  const reduced = useReducedMotion();
  const scale = useSharedValue<number>(reduced ? 1 : TOAST_MOTION.badgeFrom);
  const opacity = useSharedValue(0);
  useEffect(() => {
    if (reduced) {
      opacity.value = withTiming(1, { duration: GD_MS.reduced, reduceMotion: ReduceMotion.Never });
      return;
    }
    scale.value = withDelay(TOAST_MOTION.badgeDelayMs, withSpring(1, GD_SPRINGS.control));
    opacity.value = withDelay(TOAST_MOTION.badgeDelayMs, withSpring(1, GD_SPRINGS.control));
  }, []);
  return useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));
};
