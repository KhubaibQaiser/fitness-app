import { useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { isWeb } from '@gymos/platform';
import { WIDE_PX } from './today-skeleton-styles';

/**
 * Which row shape Today's skeleton draws (O66): the loaded row's rule, the list's own width, wide from
 * 560 px. Web draws both shapes and a container query on the list shows one (`byContainer`,
 * today-skeleton-styles.ts), so the server's HTML is right with no measure, and no measure runs there: a
 * second switch could disagree with the query. Native measures: `onLayout` goes on a row's box, and before
 * the first measure the skeleton is narrow, as a loaded row.
 */
export const useSkeletonShape = () => {
  const [measured, setMeasured] = useState<boolean>();
  if (isWeb) return { wide: true, narrow: true, byContainer: true, onLayout: undefined } as const;
  const onLayout = ({ nativeEvent: { layout } }: LayoutChangeEvent) => {
    // A 0 width is a box that isn't laid out, not a list's width.
    if (layout.width > 0) setMeasured(layout.width >= WIDE_PX);
  };
  return {
    wide: measured === true,
    narrow: measured !== true,
    byContainer: false,
    onLayout,
  } as const;
};
