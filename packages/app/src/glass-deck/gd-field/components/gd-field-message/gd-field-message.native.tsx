import { Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  withTiming,
  type EntryExitAnimationFunction,
} from 'react-native-reanimated';
import { GD_FORM, GD_MS, GdIcon, gdLine } from '@gymos/ui';
import { gdText } from '../../../gd-text';
import { useGdFormColors } from '../../../use-gd-form-colors';
import type { GdFieldMessageProps } from '../../gd-field-types';

/**
 * Native: the line under a well (9.11). The error arrives with `FadeIn` and a 4 px drop (240 ms `OUT`); reduced
 * motion: a 120 ms fade. The error line is a live region so a screen reader reads it when it arrives.
 */
export const GdFieldMessage = ({
  id,
  helper: helperProp,
  error: errorProp,
}: GdFieldMessageProps) => {
  const helper = gdLine(helperProp);
  const error = gdLine(errorProp);
  const { c, reduced, leaving } = useGdFormColors();
  const pad = {
    paddingTop: GD_FORM.field.helperPadding.top,
    paddingHorizontal: GD_FORM.field.helperPadding.horizontal,
  };
  if (error !== undefined) {
    const { arriveFromY, arriveMs, arriveBezier } = GD_FORM.field.error;
    const timing = { duration: arriveMs, easing: Easing.bezier(...arriveBezier) };
    const drop: EntryExitAnimationFunction = () => {
      'worklet';
      return {
        initialValues: { opacity: 0, transform: [{ translateY: arriveFromY }] },
        animations: {
          opacity: withTiming(1, timing),
          transform: [{ translateY: withTiming(0, timing) }],
        },
      };
    };
    const entering = reduced ? FadeIn.duration(GD_MS.reduced).easing(Easing.linear) : drop;
    return (
      <Animated.View
        nativeID={id}
        {...(leaving ? {} : { entering })}
        accessibilityLiveRegion="polite"
        style={[
          { flexDirection: 'row', alignItems: 'flex-start', gap: GD_FORM.field.error.gap },
          pad,
        ]}
      >
        <View style={{ marginTop: GD_FORM.field.error.iconTop }}>
          <GdIcon name="warn" use="kind" color={c.flag} />
        </View>
        <Text style={[gdText('fieldError', 'phone'), { color: c.flag, flex: 1 }]}>{error}</Text>
      </Animated.View>
    );
  }
  if (helper === undefined) return null;
  return (
    <Text nativeID={id} style={[gdText('fieldHelper', 'phone'), { color: c.ink2 }, pad]}>
      {helper}
    </Text>
  );
};
