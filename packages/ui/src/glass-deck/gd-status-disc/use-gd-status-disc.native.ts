import { useEffect, useEffectEvent } from 'react';
import {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useReducedMotion } from '../../motion/use-reduced-motion';
import { GD_MS, GD_SPRINGS } from '../gd-motion';
import { GD_DISC_GROW } from './gd-status-disc-props';

export const useGdStatusDisc = () => {
  const reduced = useReducedMotion();
  const scale = useSharedValue<number>(reduced ? 1 : GD_DISC_GROW.from);
  const opacity = useSharedValue(0);
  const startDisc = useEffectEvent(() => {
    if (reduced) {
      opacity.value = withTiming(1, { duration: GD_MS.reduced, reduceMotion: ReduceMotion.Never });
      return;
    }
    scale.value = withDelay(GD_DISC_GROW.delayMs, withSpring(1, GD_SPRINGS.control));
    opacity.value = withDelay(GD_DISC_GROW.delayMs, withSpring(1, GD_SPRINGS.control));
  });

  useEffect(function playDiscOnMount() {
    startDisc();
  }, []);
  return useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));
};
