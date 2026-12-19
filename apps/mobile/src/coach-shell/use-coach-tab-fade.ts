import { useEffect, useState } from 'react';
import {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { coachTabFadeMs } from '@gymos/app/features/shell/coach-shell';
import { motion, useReducedMotion } from '@gymos/ui';

/**
 * A tab's side of a dock switch (motion.md 4.2 peer, O409): the arriving tab fades in while the leaving one fades
 * out, 220 ms `standard`, 120 ms under reduced motion. The leaving tab's native views stay attached until its fade
 * ends, then detach as the default tab slot does. `appear` is false only for the tab the shell opens on, which
 * stands at once (the dock's entrance is the shell's only arrival).
 */
export const useCoachTabFade = (focused: boolean, appear: boolean) => {
  const reduced = useReducedMotion();
  const opacity = useSharedValue(focused && !appear ? 1 : 0);
  const [attached, setAttached] = useState(focused);
  if (focused && !attached) setAttached(true);
  useEffect(() => {
    opacity.value = withTiming(
      focused ? 1 : 0,
      {
        duration: coachTabFadeMs(reduced),
        easing: Easing.bezier(...motion.easing.standard),
        // The reduced fade is chosen above, so the system setting must not cut it.
        reduceMotion: ReduceMotion.Never,
      },
      (finished) => {
        if (finished === true && !focused) scheduleOnRN(setAttached, false);
      },
    );
  }, [focused, reduced, opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return { attached, style };
};
