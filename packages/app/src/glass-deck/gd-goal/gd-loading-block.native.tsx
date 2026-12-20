import type { ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { useGdBreath } from '../use-gd-breath.native';
import { useGdSkeletonFill } from '../use-gd-skeleton-fill';

/**
 * Native: one block of a part while its screen loads (Tools state 1, shared 9.8), the Goal part's and the Tools
 * screen's own: the block keeps its own box, its content is
 * hidden, and the `field` fill breathes over it (radius 8, or the block's own: 16 for a field well, 17 for a
 * choice), so nothing moves when the numbers arrive. Loaded, it is the content alone.
 */
export const GdLoadingBlock = ({
  loading,
  radius,
  style,
  children,
}: {
  loading: boolean;
  radius?: number | undefined;
  style?: ViewStyle | undefined;
  children: ReactNode;
}) => {
  const fill = useGdSkeletonFill();
  const breath = useGdBreath();
  if (!loading) return style === undefined ? children : <View style={style}>{children}</View>;
  return (
    <View style={style} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={{ opacity: 0 }}>{children}</View>
      <Animated.View
        pointerEvents="none"
        style={[
          { position: 'absolute', inset: 0 },
          fill,
          radius === undefined ? null : { borderRadius: radius },
          breath,
        ]}
      />
    </View>
  );
};
