import { useEffect, useRef } from 'react';
import {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { haptic } from '@gymos/platform';
import { GD_FORM, gdShakeFrames, useReducedMotion } from '@gymos/ui';
import { useGdLeaving } from '../gd-leaving-context';

/**
 * Native: one shake each time `trigger` rises (9.15, 10.8): `withSequence` of `withTiming` steps on `translateX`,
 * the curve on each step, with the system "error" haptic. Never under reduced motion.
 */
export const useGdShake = (trigger: number) => {
  const reduced = useReducedMotion();
  const x = useSharedValue(0);
  const leaving = useGdLeaving();
  const seen = useRef(trigger);
  useEffect(
    function playNativeShakeOnTriggerRise() {
      // A rise shakes; a fall (the screen resetting the count) only resets what was seen.
      const rose = trigger > seen.current;
      seen.current = trigger;
      // The old content of an exchange is not the one that answered: it neither shakes nor buzzes.
      if (!rose || leaving) return;
      haptic('error');
      const frames = gdShakeFrames(reduced);
      if (frames === null) return;
      const steps = frames.slice(1);
      x.value = withSequence(
        ...steps.map((f) =>
          withTiming(f.translateX, {
            duration: GD_FORM.shake.ms / steps.length,
            easing: Easing.bezier(...GD_FORM.shake.bezier),
          }),
        ),
      );
    },
    [trigger, reduced, leaving, x],
  );
  return useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
};
