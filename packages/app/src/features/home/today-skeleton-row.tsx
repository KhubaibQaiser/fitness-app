'use client';

import { Skeleton, SkeletonCircle, XStack, YStack } from '@gymos/ui';

/**
 * A bone shaped like the queue row it replaces (the mock's `.sk-q`). Wide: 64 px, with the chip and
 * action columns. Narrow: a quiet 72 px row, or the lead with two reason lines and a full-width action.
 */
export const TodaySkeletonRow = ({
  wide,
  lead = false,
  hairline = false,
}: {
  wide: boolean;
  lead?: boolean;
  /** Wide: the row sits under a 1 px hairline, which is part of its 64 px (the mock's pitch, and the loaded row's). */
  hairline?: boolean;
}) =>
  wide ? (
    // The gap is `.qrow`'s 12 px, as the kit's row.
    <XStack
      minHeight={hairline ? 63 : 64}
      alignItems="center"
      gap={12}
      paddingHorizontal={16}
      paddingVertical={8}
    >
      <SkeletonCircle size={40} />
      {/* The mock's grid stretches its 22 and 20 px tracks over the row's free height, half each: the
          column fills the row and the two boxes grow alike, so the bones sit 11 px apart, not 8. */}
      <YStack flex={1} minWidth={0} alignSelf="stretch">
        <XStack flexGrow={1} flexBasis={22} alignItems="center">
          <Skeleton width={140} height={14} borderRadius={6} />
        </XStack>
        <XStack flexGrow={1} flexBasis={20} alignItems="center">
          <Skeleton width={220} height={12} borderRadius={6} />
        </XStack>
      </YStack>
      <XStack width={184}>
        <Skeleton width={132} height={24} borderRadius={6} />
      </XStack>
      <XStack width={152} justifyContent="flex-end">
        <Skeleton width={120} height={36} borderRadius={10} />
      </XStack>
    </XStack>
  ) : (
    <XStack minHeight={72} alignItems={lead ? 'flex-start' : 'center'} gap={12} padding={12}>
      <SkeletonCircle size={40} />
      <YStack flex={1} minWidth={0}>
        <XStack height={22} alignItems="center">
          <Skeleton width={112} height={14} borderRadius={6} />
        </XStack>
        <YStack marginTop={2}>
          <Skeleton width={140} height={24} borderRadius={6} />
        </YStack>
        {lead ? (
          <>
            <YStack height={44} marginTop={6} justifyContent="space-around">
              <Skeleton width="86%" height={12} borderRadius={6} />
              <Skeleton width="48%" height={12} borderRadius={6} />
            </YStack>
            <YStack marginTop={12}>
              <Skeleton width="100%" height={44} borderRadius={10} />
            </YStack>
          </>
        ) : null}
      </YStack>
    </XStack>
  );
