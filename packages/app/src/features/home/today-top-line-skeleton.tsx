'use client';

import { Skeleton, TYPE_ROLE_STYLES, XStack, YStack } from '@gymos/ui';
import {
  SKELETON_TOP_LINE_CLASS,
  SKELETON_TOP_ONE_CLASS,
  SKELETON_TOP_TWO_CLASS,
} from './today-skeleton-styles';
import { useSkeletonShape } from './use-skeleton-shape';

// The mock's `.topline-sk` bars: the one of a one-line top line, and the two it wraps to in a narrower box.
const BARS = [
  { width: '62%', oneLine: true },
  { width: '48%', oneLine: false },
  { width: '92%', oneLine: false },
] as const;
// A bar's box is one line of the loaded top line: the headline role's line, as the role holds it (a
// responsive value on web, a number on native).
const ROLE_LINE = TYPE_ROLE_STYLES.headline.lineHeight;
const LINE = ROLE_LINE.includes(':') ? ROLE_LINE : parseFloat(ROLE_LINE);

/**
 * Loading: the top line's bones, one line or two as the loaded line in a box this wide
 * (`ONE_LINE_TOP_LINE_PX`), so nothing below moves when the data lands. Web draws all three bars and a
 * container query on this box shows the ones that fit, from the server's HTML on; its CSS is the `<style>`
 * TodaySkeleton renders, which is on the screen whenever this is. Native measures the box.
 */
export const TodayTopLineSkeleton = () => {
  const { oneLineTopLine, byContainer, onLayout } = useSkeletonShape();
  return (
    <YStack
      aria-hidden
      testID="today-top-line-skeleton"
      {...(byContainer ? { className: SKELETON_TOP_LINE_CLASS } : {})}
      {...(onLayout ? { onLayout } : {})}
    >
      {BARS.filter((bar) => byContainer || bar.oneLine === oneLineTopLine).map((bar) => (
        <XStack
          key={bar.width}
          height={LINE}
          alignItems="center"
          testID="today-top-line-skeleton-bar"
          {...(byContainer
            ? { className: bar.oneLine ? SKELETON_TOP_ONE_CLASS : SKELETON_TOP_TWO_CLASS }
            : {})}
        >
          <Skeleton width={bar.width} height={14} borderRadius={6} />
        </XStack>
      ))}
    </YStack>
  );
};
