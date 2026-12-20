import { View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { type AnimatedStyle } from 'react-native-reanimated';
import { GdIcon, type GdIconName } from '@gymos/ui';

type Fade = StyleProp<AnimatedStyle<StyleProp<ViewStyle>>>;

/**
 * A row's status or action icon changing colour with its words (design.md 7.4, shared 9.28): the kit's icon takes
 * a plain colour, so the unread and the read icon are stacked and cross-fade on the row's own read progress,
 * after the row's wait, over 240 ms on `ease` (120 ms linear under reduced motion).
 */
export const InboxNativeFadeIcon = ({
  name,
  from,
  to,
  out,
  into,
}: {
  name: GdIconName;
  from: string;
  to: string;
  out: Fade;
  into: Fade;
}) => (
  <View>
    <Animated.View style={out}>
      <GdIcon name={name} use="listStatus" color={from} />
    </Animated.View>
    <Animated.View style={[{ position: 'absolute' }, into]}>
      <GdIcon name={name} use="listStatus" color={to} />
    </Animated.View>
  </View>
);
