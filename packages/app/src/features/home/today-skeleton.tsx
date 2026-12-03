'use client';

import { isWeb } from '@gymos/platform';
import { Card, Skeleton, SkeletonRegion, XStack, YStack } from '@gymos/ui';
import { GROUP_GAP } from './today-queue';
import { TodaySkeletonRow } from './today-skeleton-row';

// The mock's loading frames: the lead's row alone, then a group of five from 744 px, of four on phones.
const GROUPS = [
  { heading: 96, wide: 1, narrow: 1 },
  { heading: 120, wide: 5, narrow: 4 },
];

/**
 * Loading, the queue's part, laid out as the loaded queue so nothing shifts (the mock's `.skel`): a
 * heading bar per group and rows in cards with hairlines. The top line's and the chips' bones are the
 * screen's, in the same slots as the loaded ones. Web draws both row shapes and shows one by width;
 * native rows are narrow.
 */
export const TodaySkeleton = () => (
  <SkeletonRegion label="Loading Today">
    {GROUPS.map((g, group) => (
      <YStack key={g.heading} marginTop={group === 0 ? 0 : GROUP_GAP}>
        <XStack minHeight={22} marginBottom={8} alignItems="center">
          <Skeleton width={g.heading} height={14} borderRadius={6} />
        </XStack>
        <Card padding={0} gap={0}>
          {Array.from({ length: isWeb ? g.wide : g.narrow }, (_, row) => (
            <YStack
              key={row}
              // A row only the wide list has: no bone and no hairline on phones.
              {...(row >= g.narrow ? { className: 'gymos-from-tablet' } : {})}
              {...(row > 0 ? { borderTopWidth: 1, borderTopColor: 'borderSubtle' } : {})}
            >
              {isWeb ? (
                <YStack className="gymos-from-tablet" testID="today-skeleton-wide">
                  <TodaySkeletonRow wide hairline={row > 0} />
                </YStack>
              ) : null}
              {row < g.narrow ? (
                <YStack
                  testID="today-skeleton-narrow"
                  {...(isWeb ? { className: 'gymos-below-tablet' } : {})}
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
