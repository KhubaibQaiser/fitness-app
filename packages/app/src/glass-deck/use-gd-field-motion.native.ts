import { useEffect } from 'react';
import {
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { GD_BEZIER, GD_FORM, GD_MS } from '@gymos/ui';

/**
 * Native focus (9.11, 10.8): one shared value 0 to 1 set from focus and blur, read through `interpolateColor`.
 * The well's fill takes 240 ms on `ease`, the label colour 140 ms `linear`; reduced motion takes 120 ms for both.
 */
export const useGdFieldMotion = (
  focused: boolean,
  reduced: boolean,
  colors: { well: string; field: string; ink2: string; ink: string },
) => {
  const fill = useSharedValue(0);
  const label = useSharedValue(0);
  useEffect(() => {
    const to = focused ? 1 : 0;
    fill.value = withTiming(to, {
      duration: reduced ? GD_MS.reduced : GD_FORM.field.wellMs,
      easing: Easing.bezier(...GD_BEZIER.ease),
    });
    label.value = withTiming(to, {
      duration: reduced ? GD_MS.reduced : GD_FORM.field.labelMs,
      easing: Easing.linear,
    });
  }, [focused, reduced, fill, label]);
  const wellStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(fill.value, [0, 1], [colors.well, colors.field]),
  }));
  const labelStyle = useAnimatedStyle(() => ({
    color: interpolateColor(label.value, [0, 1], [colors.ink2, colors.ink]),
  }));
  return { wellStyle, labelStyle };
};
