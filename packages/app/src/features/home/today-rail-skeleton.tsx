'use client';

import { Card, Skeleton, SkeletonCircle, SkeletonRegion, XStack, YStack } from '@gymos/ui';

const ROWS = [0, 1, 2];

/**
 * Loading, desktop rail: the week card and the activity card as bones (the mock's `.sk-card-h`, `.sk-wk`,
 * `.sk-lrow`). Each bone sits in its loaded line's box, so the cards are the loaded cards' height: the
 * week card's 22, 12 + 24 + 8, 8 and 8 + 16; the activity heading's 16 + 22 + 4.
 */
export const TodayRailSkeleton = () => (
  <SkeletonRegion label="Loading this week" gap={16}>
    <Card gap={0}>
      <XStack height={22} alignItems="center">
        <Skeleton width={96} height={16} borderRadius={6} />
      </XStack>
      <XStack
        height={24}
        marginTop={12}
        marginBottom={8}
        justifyContent="space-between"
        alignItems="center"
      >
        <Skeleton width={110} height={12} borderRadius={6} />
        <Skeleton width={72} height={20} borderRadius={6} />
      </XStack>
      <Skeleton width="100%" height={8} borderRadius={999} />
      <XStack height={16} marginTop={8} alignItems="center">
        <Skeleton width="70%" height={10} borderRadius={6} />
      </XStack>
    </Card>
    <Card padding={0} gap={0}>
      <XStack
        height={42}
        alignItems="center"
        paddingHorizontal={16}
        paddingTop={16}
        paddingBottom={4}
      >
        <Skeleton width={96} height={16} borderRadius={6} />
      </XStack>
      {ROWS.map((row) => (
        <XStack
          key={row}
          minHeight={56}
          alignItems="center"
          gap={12}
          paddingHorizontal={16}
          paddingVertical={8}
          {...(row > 0 ? { borderTopWidth: 1, borderTopColor: 'borderSubtle' } : {})}
        >
          {/* The mock's loading rows: an 18 px disc, then 58% x 12 and, 6 px under it, 40% x 10. */}
          <SkeletonCircle size={18} />
          <YStack flex={1} gap={6}>
            <Skeleton width="58%" height={12} borderRadius={6} />
            <Skeleton width="40%" height={10} borderRadius={6} />
          </YStack>
        </XStack>
      ))}
    </Card>
  </SkeletonRegion>
);
