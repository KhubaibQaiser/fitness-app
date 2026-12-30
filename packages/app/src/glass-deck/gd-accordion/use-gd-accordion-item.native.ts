import { useEffect } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { GD_BEZIER, GD_MS, GD_SPRINGS } from '@gymos/ui';

/** CSS `ease`, the curve a transition with none named runs on (10.2). */
const EASE = Easing.bezier(...GD_BEZIER.ease);
/** The app chooses the reduced motion itself (10.6), so Reanimated must not cut it again for the system setting. */
const OWN = ReduceMotion.Never;

/**
 * Native: one accordion item's motion (shared 9.40). The body's height is its measured height (from `onLayout`)
 * times a 0 to 1 fold on the layout spring; its opacity over 240 ms on `ease`; the chevron turns 180° on the
 * control spring. Reduced motion: no fold and no turn, a 120 ms linear fade (10.6).
 */
export const useGdAccordionItem = (on: boolean, reduced: boolean) => {
  const measured = useSharedValue(0);
  const fold = useSharedValue(on ? 1 : 0);
  const shown = useSharedValue(on ? 1 : 0);
  const turn = useSharedValue(on ? 180 : 0);
  useEffect(() => {
    const to = on ? 1 : 0;
    fold.value = reduced ? to : withSpring(to, { ...GD_SPRINGS.layout, reduceMotion: OWN });
    shown.value = withTiming(to, {
      duration: reduced ? GD_MS.reduced : GD_MS.move,
      easing: reduced ? Easing.linear : EASE,
      reduceMotion: OWN,
    });
    turn.value = reduced
      ? to * 180
      : withSpring(to * 180, { ...GD_SPRINGS.control, reduceMotion: OWN });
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
