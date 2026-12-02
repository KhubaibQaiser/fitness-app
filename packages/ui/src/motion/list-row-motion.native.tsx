'use client';

import type { ReactNode } from 'react';
import Animated from 'react-native-reanimated';
import { useListRowMotion } from './use-list-row-motion.native';

/**
 * Native: wrap each row of a short list, keyed by the row. A removed row fades out, and the rows below
 * slide into its place on the UI thread. Reduced motion: the rows snap and the leaving row fades in 120 ms.
 */
export const ListRowMotion = ({ children }: { children: ReactNode }) => {
  const { exiting, layout } = useListRowMotion();
  return (
    <Animated.View exiting={exiting} {...(layout && { layout })}>
      {children}
    </Animated.View>
  );
};
