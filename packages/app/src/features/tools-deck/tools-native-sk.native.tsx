import type { ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { useGdBreath } from '../../glass-deck/use-gd-breath.native';
import { useGdSkeletonFill } from '../../glass-deck/use-gd-skeleton-fill';

/**
 * Native: one block of Tools while it loads (state 1, shared 9.8): the block keeps its own box, its content is
 * hidden, and the `field` fill breathes over it (radius 8, or the block's own: 16 for a field well, 17 for a
 * choice), so nothing moves when the numbers arrive. Loaded, it is the content alone.
 */
export const ToolsNativeSk = ({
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
