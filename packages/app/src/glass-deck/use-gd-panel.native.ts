import { useMemo } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
  type EntryExitAnimationFunction,
} from 'react-native-reanimated';
import { GD_FORM, GD_MS, GD_SPRINGS, gdExchangeMoves, useReducedMotion } from '@gymos/ui';

/**
 * Native panel (9.10, 10.8): the height is a shared value set from `onLayout` of the content and moved with
 * `withSpring(layout)`; the first layout, a layout before the screen is ready and every layout under reduced
 * motion set it at once. The content exchange is two keyed children with `entering` (from 16 px, 100 ms in, on
 * the layout spring) and `exiting` (100 ms `linear`, sliding 16 px away). Reduced motion: no exit, a 120 ms fade in.
 * The top edge is not carried (see the build log).
 */
export const useGdPanel = (direction: 1 | -1, ready: boolean) => {
  const reduced = useReducedMotion();
  const height = useSharedValue<number | null>(null);
  const onContentLayout = (e: LayoutChangeEvent) => {
    const next = e.nativeEvent.layout.height + 2 * GD_FORM.panel.padding;
    height.value =
      height.value === null || !ready || reduced ? next : withSpring(next, GD_SPRINGS.layout);
  };
  const heightStyle = useAnimatedStyle(() =>
    height.value === null ? {} : { height: height.value },
  );
  const { entering, exiting } = useMemo(() => {
    const { outTo, inFrom } = gdExchangeMoves(direction);
    const { inDelayMs, outMs } = GD_FORM.panel.exchange;
    const enter: EntryExitAnimationFunction = () => {
      'worklet';
      return {
        initialValues: { opacity: 0, transform: [{ translateX: inFrom }] },
        animations: {
          opacity: withDelay(inDelayMs, withSpring(1, GD_SPRINGS.layout)),
          transform: [{ translateX: withDelay(inDelayMs, withSpring(0, GD_SPRINGS.layout)) }],
        },
      };
    };
    const exit: EntryExitAnimationFunction = () => {
      'worklet';
      return {
        initialValues: { opacity: 1, transform: [{ translateX: 0 }] },
        animations: {
          opacity: withTiming(0, { duration: outMs, easing: Easing.linear }),
          transform: [
            { translateX: withTiming(outTo, { duration: outMs, easing: Easing.linear }) },
          ],
        },
      };
    };
    return reduced
      ? { entering: FadeIn.duration(GD_MS.reduced).easing(Easing.linear), exiting: undefined }
      : { entering: enter, exiting: exit };
  }, [direction, reduced]);
  return { heightStyle, onContentLayout, entering, exiting };
};
