import { Pressable } from 'react-native';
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
  fill = false,
  disabled,
  children,
  ...rest
}: GdPressableProps) => {
  const press = useGdPress();
  return (
    <Pressable
      {...rest}
      {...(disabled === true ? { disabled } : { onPressIn: press.onPressIn })}
      {...(hitSlopY > 0 ? { hitSlop: { top: hitSlopY, bottom: hitSlopY } } : {})}
      onPressOut={press.onPressOut}
      style={style}
    >
      {/* `flexGrow`, not `flex: 1`: a zero basis collapses the control to nothing when the Pressable has no set height. */}
      <Animated.View style={[fill ? { flexGrow: 1 } : null, contentStyle, press.style]}>
        {children}
      </Animated.View>
    </Pressable>
  );
};
