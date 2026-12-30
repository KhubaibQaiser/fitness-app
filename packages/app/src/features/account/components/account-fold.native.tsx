import type { ReactNode } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useAccountFold } from '../use-account-fold.native';

/**
 * Native: a block that folds open and shut (Account 5.2, 7.3), hidden from assistive technology while shut.
 * The inner view keeps its own height, so it measures the room the block opens to.
 */
export const AccountFold = ({
  open,
  reduced,
  children,
}: {
  open: boolean;
  reduced: boolean;
  children: ReactNode;
}) => {
  const fold = useAccountFold(open, reduced);
  return (
    <Animated.View
      style={fold.style}
      accessibilityElementsHidden={!open}
      importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
    >
      <View onLayout={fold.onLayout}>{children}</View>
    </Animated.View>
  );
};
