import { Pressable, StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';
import { useGdPress } from '@gymos/ui';
import type { GdPressableProps } from './gd-pressable-types';

/**
 * Native: a control with the Glass Deck press (shared design.md 9.2, 10.3). The outer `Pressable` takes
 * the layout and the touch slop; the inner animated view takes the look and scales. Web: `gd-pressable.tsx`.
 */
export const GdPressable = ({
  style,
  contentStyle,
  hitSlopY = 0,
  disabled,
  children,
  ...rest
}: GdPressableProps) => {
  const press = useGdPress();
  const { height, minHeight } = StyleSheet.flatten(style) ?? {};
  // The content fills only a Pressable with a set height or minimum. Beside a content-sized one it would grow
  // into all the height its parent offers, and in the form panel (its height follows its content) that is a
  // feedback loop: "Forgot password?" grew without end and pushed the Sign in button off screen (#549).
  const fill = height !== undefined || minHeight !== undefined;
  return (
    <Pressable
      {...rest}
      {...(disabled === true ? { disabled } : { onPressIn: press.onPressIn })}
      {...(hitSlopY > 0 ? { hitSlop: { top: hitSlopY, bottom: hitSlopY } } : {})}
      onPressOut={press.onPressOut}
      style={style}
    >
      {/* `flexGrow`, not `flex: 1`: a zero basis collapses the control when the Pressable's height is not set. */}
      <Animated.View style={[fill ? { flexGrow: 1 } : null, contentStyle, press.style]}>
        {children}
      </Animated.View>
    </Pressable>
  );
};
