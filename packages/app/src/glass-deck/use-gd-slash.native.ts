import { useEffect } from 'react';
import { Easing, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import { GD_FORM, useReducedMotion } from '@gymos/ui';

/** Native: the slash's dash offset, moved over 240 ms on `out` when the target changes (9.12); reduced motion cuts. Starts at the target, so the first draw does not animate. */
export const useGdSlash = (target: number) => {
  const reduced = useReducedMotion();
  const offset = useSharedValue(target);
  useEffect(() => {
    offset.value = reduced
      ? target
      : withTiming(target, {
          duration: GD_FORM.reveal.slashMs,
          easing: Easing.bezier(...GD_FORM.reveal.slashBezier),
        });
  }, [target, reduced, offset]);
  return useAnimatedProps(() => ({ strokeDashoffset: offset.value }));
};
