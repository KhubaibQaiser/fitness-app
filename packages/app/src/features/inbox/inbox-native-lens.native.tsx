import Animated from 'react-native-reanimated';
import { GD_LIST, GlassDeckRecipe } from '@gymos/ui';
import { useInboxNativeLens } from './use-inbox-native-lens.native';

/**
 * The phone's lens (design.md 5.8, shared 9.16) under a pressed row, or for 4000 ms after an arrow key: the list's
 * first item, under every row, its height following the row's. Its motion: `use-inbox-native-lens.native.ts`.
 */
export const InboxNativeLens = ({
  box,
  reduced,
}: {
  box: { top: number; height: number } | null;
  reduced: boolean;
}) => {
  const { move, shadow } = useInboxNativeLens(box, reduced);
  const { radius } = GD_LIST.lens;
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        { position: 'absolute', top: 0, start: 0, end: 0, borderRadius: radius, boxShadow: shadow },
        move,
      ]}
    >
      <GlassDeckRecipe recipe="thumb" radius={radius} style={{ position: 'absolute', inset: 0 }} />
    </Animated.View>
  );
};
