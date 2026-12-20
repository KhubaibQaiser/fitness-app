import type { ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { useGdBreath } from './use-gd-breath.native';
import { useGdSkeletonFill } from './use-gd-skeleton-fill';

/**
 * Native: one block of a part while its screen loads (Tools state 1, shared 9.8), the Goal part's and the Tools
 * screen's own: the block keeps its own box, its content is hidden, and the `field` fill breathes over it
 * (radius 8, or the block's own: 16 for a field well, 17 for a choice), so nothing moves when the numbers
 * arrive. `style` is the block's box in its parent (margins, flex sizing); `contentStyle` lays out what it holds
 * (a row, a gap), loading or not. The tree keeps one shape in both states, so the content is not remounted when
 * the numbers arrive (https://react.dev/learn/preserving-and-resetting-state).
 */
export const GdLoadingBlock = ({
  loading,
  radius,
  style,
  contentStyle,
  children,
}: {
  loading: boolean;
  radius?: number | undefined;
  style?: ViewStyle | undefined;
  contentStyle?: ViewStyle | undefined;
  children: ReactNode;
}) => {
  const fill = useGdSkeletonFill();
  const breath = useGdBreath();
  return (
    <View
      style={style}
      accessibilityElementsHidden={loading}
      importantForAccessibility={loading ? 'no-hide-descendants' : 'auto'}
    >
      <View style={[contentStyle, { opacity: loading ? 0 : 1 }]}>{children}</View>
      {loading ? (
        <Animated.View
          pointerEvents="none"
          style={[
            { position: 'absolute', inset: 0 },
            fill,
            radius === undefined ? null : { borderRadius: radius },
            breath,
          ]}
        />
      ) : null}
    </View>
  );
};
