import { useEffect } from 'react';
import {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { GD_BEZIER, GD_MS } from '@gymos/ui';
import { useGdAccordionItem } from '../../glass-deck/gd-accordion/use-gd-accordion-item.native';
import { useToolsNativeLook } from './use-tools-native-look.native';

/**
 * Native: the results pane's look and motion (Tools 5.3, shared 9.34). Pinned, it takes the `bar` fill and the
 * shadow `0 1px 0 edge, 0 16px 24px -20px lift-sh` over 240 ms; the working folds open on the layout spring with
 * the round button's turn on the control spring (the accordion's fold, 9.40), and the side figures fade out
 * while it is open (3.5). Reduced motion: 120 ms fades, no turn, no fold (7.8).
 */
export const useToolsNativeResults = (stuck: boolean, open: boolean, reduced: boolean) => {
  const look = useToolsNativeLook();
  const fold = useGdAccordionItem(open, reduced);
  const pinned = useSharedValue(stuck ? 1 : 0);
  const side = useSharedValue(open ? 0 : 1);
  useEffect(() => {
    // The app picks the reduced motion itself (10.6): Reanimated must not cut it again. Web names no curve: CSS `ease`.
    const fade = {
      duration: reduced ? GD_MS.reduced : GD_MS.move,
      easing: reduced ? Easing.linear : Easing.bezier(...GD_BEZIER.ease),
      reduceMotion: ReduceMotion.Never,
    };
    pinned.value = withTiming(stuck ? 1 : 0, fade);
    side.value = withTiming(open ? 0 : 1, fade);
  }, [stuck, open, reduced, pinned, side]);
  const pinnedStyle = useAnimatedStyle(() => ({ opacity: pinned.value }));
  const sideStyle = useAnimatedStyle(() => ({ opacity: side.value }));
  return {
    look,
    fold,
    pinnedStyle,
    sideStyle,
    lift: [
      { offsetX: 0, offsetY: 1, blurRadius: 0, spreadDistance: 0, color: look.c.edge },
      { offsetX: 0, offsetY: 16, blurRadius: 24, spreadDistance: -20, color: look.c.liftSh },
    ],
  };
};
