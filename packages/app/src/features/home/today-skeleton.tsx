'use client';

import { Skeleton, SkeletonCircle, SkeletonRegion, XStack, YStack } from '@gymos/ui';

const ROWS = [0, 1, 2, 3, 4];

/** Loading: the top line, the chips and rows shaped like the narrow queue row (72 px) they replace. */
export const TodaySkeleton = () => (
  <SkeletonRegion label="Loading Today" gap="4">
    <Skeleton width="70%" height={24} />
    <XStack gap="2">
      {ROWS.map((i) => (
        <Skeleton key={i} width={96} height={36} borderRadius="radiusControl" />
      ))}
    </XStack>
    <YStack gap="2">
      {ROWS.map((i) => (
        <XStack key={i} minHeight={72} alignItems="center" gap="3" paddingHorizontal={12}>
          <SkeletonCircle size={40} />
          <YStack flex={1} gap="2">
            <Skeleton width="50%" height={16} />
            <Skeleton width={140} height={24} borderRadius="radiusControl" />
          </YStack>
        </XStack>
      ))}
    </YStack>
  </SkeletonRegion>
);
