'use client';

import { Card, Skeleton, SkeletonRegion, XStack, YStack } from '@gymos/ui';
import { GROUP_GAP } from './today-queue';
import { TodaySkeletonRow } from './today-skeleton-row';
import { useSkeletonShape } from './use-skeleton-shape';

// The mock's loading frames: the lead's row alone, then a group of five in a wide list, of four in a narrow one.
const GROUPS = [
  { heading: 96, wide: 1, narrow: 1 },
  { heading: 120, wide: 5, narrow: 4 },
];

/**
 * Loading, the queue's part, laid out as the loaded queue so nothing shifts (the mock's `.skel`): a
 * heading bar per group and rows in cards with hairlines. The top line's and the chips' bones are the
 * screen's, in the same slots as the loaded ones. The row shape follows the first row's own width, as a
 * loaded row's does (`useSkeletonShape`); `byWindow` is web before that measure, both shapes with CSS
 * showing one.
 */
export const TodaySkeleton = () => {
  const { wide, narrow, byWindow, onLayout } = useSkeletonShape();
  return (
    <SkeletonRegion label="Loading Today">
      {GROUPS.map((g, group) => (
        <YStack key={g.heading} marginTop={group === 0 ? 0 : GROUP_GAP}>
          <XStack minHeight={22} marginBottom={8} alignItems="center">
            <Skeleton width={g.heading} height={14} borderRadius={6} />
          </XStack>
          <Card padding={0} gap={0}>
            {Array.from({ length: wide ? g.wide : g.narrow }, (_, row) => (
              <YStack
                key={row}
                {...(group === 0 && row === 0
                  ? { onLayout, testID: 'today-skeleton-measure' }
                  : {})}
                // A row only the wide list has: no bone and no hairline on phones.
                {...(byWindow && row >= g.narrow ? { className: 'gymos-from-tablet' } : {})}
                {...(row > 0 ? { borderTopWidth: 1, borderTopColor: 'borderSubtle' } : {})}
              >
                {wide ? (
                  <YStack
                    testID="today-skeleton-wide"
                    {...(byWindow ? { className: 'gymos-from-tablet' } : {})}
                  >
                    <TodaySkeletonRow wide hairline={row > 0} />
                  </YStack>
                ) : null}
                {narrow && row < g.narrow ? (
                  <YStack
                    testID="today-skeleton-narrow"
                    {...(byWindow ? { className: 'gymos-below-tablet' } : {})}
                  >
                    <TodaySkeletonRow wide={false} lead={group === 0 && row === 0} />
                  </YStack>
                ) : null}
              </YStack>
            ))}
          </Card>
        </YStack>
      ))}
    </SkeletonRegion>
  );
};
