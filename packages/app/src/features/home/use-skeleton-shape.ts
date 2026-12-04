import { useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { isWeb } from '@gymos/platform';
import { ONE_LINE_REASON_WIDTH, ONE_LINE_TOP_LINE_WIDTH, WIDE_PX } from './today-skeleton-styles';

/**
 * Which row shape Today's skeleton draws (O66): the loaded row's rule, the list's own width, wide from
 * 560 px; and whether the narrow lead's reason is two lines (below `ONE_LINE_REASON_WIDTH`, the measured
 * width at this platform's type size). Web draws both
 * shapes and both lines, and a container query on the list shows what fits (`byContainer`,
 * today-skeleton-styles.ts), so the server's HTML is right with no measure, and no measure runs there: a
 * second switch could disagree with the query. Native measures: `onLayout` goes on a row's box, and before
 * the first measure the skeleton is a phone's, narrow with two lines, as a loaded row.
 */
export const useSkeletonShape = () => {
  const [width, setWidth] = useState<number>();
  if (isWeb)
    return {
      wide: true,
      narrow: true,
      twoReasonLines: true,
      oneLineTopLine: false,
      byContainer: true,
      onLayout: undefined,
    } as const;
  const onLayout = ({ nativeEvent: { layout } }: LayoutChangeEvent) => {
    // A 0 width is a box that isn't laid out, not a list's width.
    if (layout.width > 0) setWidth(layout.width);
  };
  const wide = width !== undefined && width >= WIDE_PX;
  return {
    wide,
    narrow: !wide,
    twoReasonLines: width === undefined || width < ONE_LINE_REASON_WIDTH,
    // The top line's skeleton measures its own box with its own call of this hook; two lines before the measure, as a phone.
    oneLineTopLine: width !== undefined && width >= ONE_LINE_TOP_LINE_WIDTH,
    byContainer: false,
    onLayout,
  } as const;
};
