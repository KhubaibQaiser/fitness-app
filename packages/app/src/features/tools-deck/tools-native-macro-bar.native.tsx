import { View } from 'react-native';
import Animated, { LinearTransition, ReduceMotion } from 'react-native-reanimated';
import { GD_SPRINGS } from '@gymos/ui';
import type { ToolsNativeLook } from './use-tools-native-look.native';

const OPACITY = [1, 0.55, 0.28] as const;
/** A change of shares resizes the parts on the layout spring (shared 9.39). */
const RESIZE = LinearTransition.springify()
  .stiffness(GD_SPRINGS.layout.stiffness)
  .damping(GD_SPRINGS.layout.damping)
  .mass(GD_SPRINGS.layout.mass)
  // The app drops the move itself under reduced motion; the system setting must not drop it again.
  .reduceMotion(ReduceMotion.Never);

/**
 * Native: the macro bar (shared 9.39): one 8 px bar, 6 below the figures, split by share with 2 px gaps, each part
 * at least 4 wide; hidden from VoiceOver. Reduced motion: the parts cut to their sizes.
 */
export const ToolsNativeMacroBar = ({
  look,
  shares,
  reduced,
}: {
  look: ToolsNativeLook;
  shares: readonly number[];
  reduced: boolean;
}) => (
  <View
    accessibilityElementsHidden
    importantForAccessibility="no-hide-descendants"
    style={{ flexDirection: 'row', gap: 2, height: 8, marginTop: 6 }}
  >
    {shares.map((share, i) => (
      <Animated.View
        // Keyed by place: the parts are protein, fat and carbs, always in that order.
        key={i}
        testID="tools-macro-part"
        {...(reduced ? {} : { layout: RESIZE })}
        style={{
          flexGrow: share,
          flexShrink: 1,
          flexBasis: 0,
          minWidth: 4,
          borderRadius: 4,
          backgroundColor: look.c.lens,
          opacity: OPACITY[i],
        }}
      />
    ))}
  </View>
);
