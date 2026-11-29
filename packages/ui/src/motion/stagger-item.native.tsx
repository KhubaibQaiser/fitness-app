'use client';

import type { ReactNode } from 'react';
import Animated from 'react-native-reanimated';
import { staggerDelay } from './tokens';
import { useEnterExit } from './use-enter-exit.native';

/** Native: the shared entrance, 30 ms per item for at most five steps; reduced motion has no stagger. */
export const StaggerItem = ({ children, index }: { children: ReactNode; index: number }) => {
  const { entering } = useEnterExit(staggerDelay(index));
  return <Animated.View entering={entering}>{children}</Animated.View>;
};
