import { useEffect } from 'react';
import {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { GD_FORM } from '@gymos/ui';

/** The caret blinks every 1.1 s, hidden for the second half (`steps(1)`, 9.13); reduced motion keeps it still and shown. */
export const useGdCaret = (reduced: boolean) => {
  const opacity = useSharedValue(1);
  useEffect(
    function blinkCodeCaret() {
      const half = GD_FORM.cells.caret.blinkMs / 2;
      if (reduced) {
        cancelAnimation(opacity);
        opacity.value = 1;
        return;
      }
      opacity.value = withRepeat(
        withSequence(
          withDelay(half, withTiming(0, { duration: 0 })),
          withDelay(half, withTiming(1, { duration: 0 })),
        ),
        -1,
      );
      return () => cancelAnimation(opacity);
    },
    [reduced, opacity],
  );
  return useAnimatedStyle(() => ({ opacity: opacity.value }));
};
