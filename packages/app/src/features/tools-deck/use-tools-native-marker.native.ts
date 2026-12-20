import { useEffect, useState } from 'react';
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

/**
 * Native: the BMI marker (shared 9.38): it glides to its place on the control spring and fades over 240 ms when
 * there is no BMI; the scale's width comes from `onLayout`. Reduced motion: it cuts to its place (10.6).
 */
export const useToolsNativeMarker = (marker: number | null, reduced: boolean) => {
  const [width, setWidth] = useState(0);
  const at = useSharedValue(marker ?? 0);
  const shown = useSharedValue(marker === null ? 0 : 1);
  useEffect(() => {
    // The app picks the reduced motion itself (10.6): Reanimated must not cut it again. Web names no curve: CSS `ease`.
    const own = ReduceMotion.Never;
    if (marker !== null)
      at.value = reduced
        ? marker
        : withSpring(marker, { ...GD_SPRINGS.control, reduceMotion: own });
    shown.value = withTiming(marker === null ? 0 : 1, {
      duration: reduced ? GD_MS.reduced : GD_MS.move,
      easing: reduced ? Easing.linear : Easing.bezier(...GD_BEZIER.ease),
      reduceMotion: own,
    });
  }, [marker, reduced, at, shown]);
  const style = useAnimatedStyle(() => ({ start: at.value * width, opacity: shown.value }));
  return {
    width,
    style,
    onLayout: (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width),
  };
};
