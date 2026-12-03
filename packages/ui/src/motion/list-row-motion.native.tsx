'use client';

import Animated from 'react-native-reanimated';
import type { ListRowMotionProps } from './list-row-motion';
import { useListRowLeave, useListRowMotion } from './use-list-row-motion.native';

/**
 * Native: wrap each row of a short list, keyed by the row (motion.md §5.1). A `leaving` row fades in place
 * at `fast`, then `onExited` fires and the caller removes it; the rows below then slide into its place on
 * the UI thread. A row removed without `leaving` fades as it goes. Reduced motion: a 120 ms fade, then a snap.
 */
export const ListRowMotion = ({ children, leaving = false, onExited }: ListRowMotionProps) => {
  const { exiting, layout } = useListRowMotion();
  const fade = useListRowLeave(leaving, onExited);
  return (
    // A leaving row has already faded, so it takes no exit animation (FadeOut would start again from 1).
    <Animated.View style={fade} {...(!leaving && { exiting })} {...(layout && { layout })}>
      {children}
    </Animated.View>
  );
};
