'use client';

import { Skeleton, XStack, YStack } from '@gymos/ui';

// The mock's `.topline-sk` bars: one line from 744 px, the two the top line wraps to on phones.
const WIDE = ['62%'] as const;
const NARROW = ['48%', '92%'] as const;

/**
 * Loading: the top line's bones, each in a 22 px line with none between, as the loaded line's 22 px lines
 * (nothing shifts). The kit's bone takes a percent width only as `100%`, so a sized box holds each.
 */
export const TodayTopLineSkeleton = ({ narrow }: { narrow: boolean }) => (
  <YStack aria-hidden>
    {(narrow ? NARROW : WIDE).map((width) => (
      <XStack key={width} height={22} alignItems="center">
        <YStack width={width}>
          <Skeleton width="100%" height={14} borderRadius={6} />
        </YStack>
      </XStack>
    ))}
  </YStack>
);
