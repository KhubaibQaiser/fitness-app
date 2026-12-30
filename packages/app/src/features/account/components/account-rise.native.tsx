import type { ReactNode } from 'react';
import Animated from 'react-native-reanimated';
import { useAccountRise } from '../use-account-rise.native';

/** Native: a block of Account's pane that takes part in the entrance (7.1). */
export const AccountRise = ({
  index,
  rising,
  reduced,
  children,
}: {
  index: number;
  rising: boolean;
  reduced: boolean;
  children: ReactNode;
}) => <Animated.View style={useAccountRise(index, rising, reduced)}>{children}</Animated.View>;
