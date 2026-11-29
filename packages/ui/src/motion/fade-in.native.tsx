'use client';

import type { ReactNode } from 'react';
import Animated from 'react-native-reanimated';
import { useEnterExit } from './use-enter-exit.native';

/** Native: Reanimated entering and exiting, run on the UI thread. Reduced motion: a 120 ms fade. */
export const FadeIn = ({
  children,
  visible = true,
  delay = 0,
}: {
  children: ReactNode;
  visible?: boolean;
  delay?: number;
}) => {
  const { entering, exiting } = useEnterExit(delay);
  return visible ? (
    <Animated.View entering={entering} exiting={exiting}>
      {children}
    </Animated.View>
  ) : null;
};
