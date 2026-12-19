import type { ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { useGdAccordionItem } from '../../glass-deck/gd-accordion/use-gd-accordion-item.native';

/**
 * Native: a box that opens to its content's height and closes to nothing (Tools' offline pill, the working, a
 * group's error line): the measured height on the layout spring with its opacity over 240 ms, the shared
 * accordion's fold (9.40). Closed, it takes no room and leaves the accessibility tree. Reduced motion: a fade.
 */
export const ToolsNativeFold = ({
  open,
  reduced,
  style,
  children,
}: {
  open: boolean;
  reduced: boolean;
  /** The content's own padding, inside the measured box. */
  style?: ViewStyle | undefined;
  children: ReactNode;
}) => {
  const fold = useGdAccordionItem(open, reduced);
  return (
    <Animated.View
      style={[{ overflow: 'hidden' }, fold.body]}
      pointerEvents={open ? 'auto' : 'none'}
      accessibilityElementsHidden={!open}
      importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
    >
      <View
        style={[{ position: 'absolute', top: 0, start: 0, end: 0 }, style]}
        onLayout={fold.onBodyLayout}
      >
        {children}
      </View>
    </Animated.View>
  );
};
