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

/**
 * Native: one accordion item's motion (shared 9.40). The body's height is its measured height (from `onLayout`)
 * times a 0 to 1 fold on the layout spring; its opacity over 240 ms; the chevron turns 180° on the control spring.
 * Reduced motion: no fold and no turn, a 120 ms fade (10.6).
 */
export const useGdAccordionItem = (on: boolean, reduced: boolean) => {
  const measured = useSharedValue(0);
  const fold = useSharedValue(on ? 1 : 0);
  const shown = useSharedValue(on ? 1 : 0);
  const turn = useSharedValue(on ? 180 : 0);
  useEffect(() => {
    const to = on ? 1 : 0;
    fold.value = reduced ? to : withSpring(to, GD_SPRINGS.layout);
    shown.value = withTiming(to, {
      duration: reduced ? GD_MS.reduced : GD_MS.move,
      easing: Easing.linear,
    });
    turn.value = reduced ? to * 180 : withSpring(to * 180, GD_SPRINGS.control);
  }, [on, reduced, fold, shown, turn]);
  const body = useAnimatedStyle(() => ({
    height: measured.value * fold.value,
    opacity: shown.value,
  }));
  const chevron = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  return {
    body,
    chevron,
    onBodyLayout: (e: LayoutChangeEvent) => {
      measured.value = e.nativeEvent.layout.height;
    },
  };
};
