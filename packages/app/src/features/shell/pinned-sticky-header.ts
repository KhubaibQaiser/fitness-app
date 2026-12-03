import type { Animated, ScrollViewProps } from 'react-native';

/** Native only (`pinned-sticky-header.native.tsx`): web pins AppScreen's header with CSS (shell-styles.ts). */
export const pinnedStickyHeader = (
  _barOverlap: Animated.Value,
): NonNullable<ScrollViewProps['StickyHeaderComponent']> => {
  throw new Error('pinnedStickyHeader is native only: web pins the header with CSS');
};
