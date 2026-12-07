import type { ReactNode } from 'react';
import type { ViewStyle } from 'react-native';

export type GdShakeProps = {
  /** Shakes once each time this goes up. Starts at 0 and does not shake on mount. */
  trigger: number;
  children: ReactNode;
  style?: ViewStyle | undefined;
};
