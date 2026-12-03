'use client';

import { isWeb } from '@gymos/platform';
import { Card, Skeleton, SkeletonRegion, XStack, YStack } from '@gymos/ui';
import { TodayChipsSkeleton } from './today-chips-skeleton';
import { TodaySkeletonRow } from './today-skeleton-row';

// Two groups, as the mock's loading frame: the first row of the first is the lead.
const GROUPS = [2, 3];

/**
 * Loading, laid out as the loaded queue so nothing shifts (the mock's `.skel`): the top line's bar, the
 * chips (in the page from 744 px; pinned on phones, by the screen), a heading bar per group and rows
 * in cards with hairlines. Web draws both row shapes and shows one by width; native rows are narrow.
 */
export const TodaySkeleton = () => (
  <SkeletonRegion label="Loading Today">
    <XStack height={22} marginTop="2" marginBottom="4" alignItems="center">
      <Skeleton width="70%" height={14} borderRadius={6} />
    </XStack>
    {isWeb ? (
      <YStack className="gymos-from-tablet" marginBottom="6">
        <TodayChipsSkeleton />
      </YStack>
    ) : null}
    {GROUPS.map((count, group) => (
      <YStack key={count} marginTop={group === 0 ? 0 : '5 md:6'}>
        <XStack minHeight={22} marginBottom={8} alignItems="center">
          <Skeleton width={96} height={14} borderRadius={6} />
        </XStack>
        <Card padding={0} gap={0}>
          {Array.from({ length: count }, (_, row) => (
            <YStack
              key={row}
              {...(row > 0 ? { borderTopWidth: 1, borderTopColor: 'borderSubtle' } : {})}
            >
              {isWeb ? (
                <YStack className="gymos-from-tablet">
                  <TodaySkeletonRow wide />
                </YStack>
              ) : null}
              <YStack {...(isWeb ? { className: 'gymos-below-tablet' } : {})}>
                <TodaySkeletonRow wide={false} lead={group === 0 && row === 0} />
              </YStack>
            </YStack>
          ))}
        </Card>
      </YStack>
    ))}
  </SkeletonRegion>
);
