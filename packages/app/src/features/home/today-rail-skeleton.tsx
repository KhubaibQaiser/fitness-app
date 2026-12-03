'use client';

import { Card, Skeleton, SkeletonCircle, SkeletonRegion, XStack, YStack } from '@gymos/ui';

const ROWS = [0, 1, 2];

/** Loading, desktop rail: the week card and the activity card as bones (the mock's `.sk-card-h`, `.sk-wk`, `.sk-lrow`). */
export const TodayRailSkeleton = () => (
  <SkeletonRegion label="Loading this week" gap="4">
    <Card gap={0}>
      <Skeleton width={96} height={16} borderRadius={6} />
      <XStack marginTop={12} marginBottom={8} justifyContent="space-between" alignItems="center">
        <Skeleton width={104} height={14} borderRadius={6} />
        <Skeleton width={72} height={20} borderRadius={6} />
      </XStack>
      <Skeleton width="100%" height={8} borderRadius={999} />
    </Card>
    <Card padding={0} gap={0}>
      <YStack paddingHorizontal={16} paddingTop={16} paddingBottom={4}>
        <Skeleton width={96} height={16} borderRadius={6} />
      </YStack>
      {ROWS.map((row) => (
        <XStack
          key={row}
          minHeight={56}
          alignItems="center"
          gap="3"
          paddingHorizontal={16}
          paddingVertical={8}
          {...(row > 0 ? { borderTopWidth: 1, borderTopColor: 'borderSubtle' } : {})}
        >
          <SkeletonCircle size={20} />
          <YStack flex={1} gap="1">
            <Skeleton width={140} height={14} borderRadius={6} />
            <Skeleton width={180} height={12} borderRadius={6} />
          </YStack>
        </XStack>
      ))}
    </Card>
  </SkeletonRegion>
);
