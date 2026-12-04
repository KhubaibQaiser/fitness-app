'use client';

import { isWeb } from '@gymos/platform';
import { Skeleton, SkeletonCircle, TYPE_ROLE_STYLES, XStack, YStack } from '@gymos/ui';

// The narrow row's text boxes are the loaded text's (the kit's queue row): one headline line for the
// name, two body lines for the reason. 22 and 44 on phone web and iOS, 24 and 48 on Android. The role
// holds "22px" on native and "22px tablet:…" on web, where the narrow row only draws below the tablet clause.
const NAME_LINE = parseFloat(TYPE_ROLE_STYLES.headline.lineHeight);
const BODY_LINE = parseFloat(TYPE_ROLE_STYLES.body.lineHeight);
const REASON_LINES = 2 * BODY_LINE;
// The wide row's boxes take the role's line as the role holds it: one headline line, one body line. On web
// that is the role's own responsive value, so the reason is 22 px below 744 px of window (a wide list in a
// narrow window) and the mock's 20 px track from 744. Native has one line, a number: 22 on iOS, 24 on Android.
const roleLine = (line: string) => (line.includes(':') ? line : parseFloat(line));
const WIDE_NAME_LINE = roleLine(TYPE_ROLE_STYLES.headline.lineHeight);
const WIDE_REASON_LINE = roleLine(TYPE_ROLE_STYLES.body.lineHeight);
// Native has the loaded wide row's 3 pt between its two texts (a tablet); on Android the loaded row grows to 67.
const WIDE_TEXT_GAP = isWeb ? 0 : 3;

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
      <YStack flex={1} minWidth={0} alignSelf="stretch" gap={WIDE_TEXT_GAP}>
        <XStack
          flexGrow={1}
          flexBasis={WIDE_NAME_LINE}
          alignItems="center"
          testID="today-skeleton-wide-name"
        >
          <Skeleton width={140} height={14} borderRadius={6} />
        </XStack>
        <XStack
          flexGrow={1}
          flexBasis={WIDE_REASON_LINE}
          alignItems="center"
          testID="today-skeleton-wide-reason"
        >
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
        <XStack height={NAME_LINE} alignItems="center" testID="today-skeleton-name">
          <Skeleton width={112} height={14} borderRadius={6} />
        </XStack>
        <YStack marginTop={2}>
          <Skeleton width={140} height={24} borderRadius={6} />
        </YStack>
        {lead ? (
          <>
            <YStack
              height={REASON_LINES}
              marginTop={6}
              justifyContent="space-around"
              testID="today-skeleton-reason"
            >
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
