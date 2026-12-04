'use client';

import { isWeb } from '@gymos/platform';
import { Skeleton, SkeletonCircle, TYPE_ROLE_STYLES, XStack, YStack } from '@gymos/ui';
import { SKELETON_REASON_LINE_2_CLASS } from './today-skeleton-styles';

// The narrow row's name box is the loaded text's (the kit's queue row): one headline line, 22 on web and
// iOS, 24 on Android. The role holds "22px" on native and "22px tablet:…" on web, 22 in every clause.
const NAME_LINE = parseFloat(TYPE_ROLE_STYLES.headline.lineHeight);
// The other text boxes take the role's line as the role holds it: one headline line, and one body line per
// reason line. On web that is the role's own responsive value, so a reason line is 22 px below 744 px of
// window and the mock's 20 px from 744, in a wide row and in a narrow one (a narrow list beside the
// sidebar). Native has one line, a number: 22 on iOS, 24 on Android.
const roleLine = (line: string) => (line.includes(':') ? line : parseFloat(line));
const WIDE_NAME_LINE = roleLine(TYPE_ROLE_STYLES.headline.lineHeight);
const REASON_LINE = roleLine(TYPE_ROLE_STYLES.body.lineHeight);
// Native has the loaded wide row's 3 pt between its two texts (a tablet); on Android the loaded row grows to 67.
const WIDE_TEXT_GAP = isWeb ? 0 : 3;
// ponytail: the kit's `md` button height (kit-button.tsx), which isn't exported; import it when the kit
// exports it, so the two can't drift. The narrow lead's action is that button: 44, and 40 from 744 px.
const LEAD_ACTION_HEIGHT = '44px tablet:40px desktop:40px';

/**
 * A bone shaped like the queue row it replaces (the mock's `.sk-q`). Wide: 64 px, with the chip and
 * action columns. Narrow: a quiet 72 px row, or the lead with its reason, two lines or one, and a
 * full-width action.
 */
export const TodaySkeletonRow = ({
  wide,
  lead = false,
  hairline = false,
  twoReasonLines = true,
  byContainer = false,
}: {
  wide: boolean;
  lead?: boolean;
  /** The row sits under a 1 px hairline, which is part of its 64 px (wide) or 72 px (narrow): the loaded row's pitch. */
  hairline?: boolean;
  /** The narrow lead: its reason takes two lines, as on a phone; one on a wider list. */
  twoReasonLines?: boolean;
  /** Web: the second reason line is drawn and the list's container query hides it (today-skeleton-styles.ts). */
  byContainer?: boolean;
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
          flexBasis={REASON_LINE}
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
    // Under a hairline the row gives it 1 px, of its minimum and of its top padding (the bones' 48 px and
    // the padding fill 72, so the minimum alone would not move it): hairline and row are the loaded row's
    // 72, whose own hairline takes no room. On Android the roles' lines make that 74, here and loaded.
    <XStack
      minHeight={hairline ? 71 : 72}
      alignItems={lead ? 'flex-start' : 'center'}
      gap={12}
      padding={12}
      {...(hairline ? { paddingTop: 11 } : {})}
    >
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
            <YStack marginTop={6} testID="today-skeleton-reason">
              <XStack height={REASON_LINE} alignItems="center" testID="today-skeleton-reason-line">
                <Skeleton width="86%" height={12} borderRadius={6} />
              </XStack>
              {twoReasonLines ? (
                <XStack
                  height={REASON_LINE}
                  alignItems="center"
                  testID="today-skeleton-reason-line"
                  {...(byContainer ? { className: SKELETON_REASON_LINE_2_CLASS } : {})}
                >
                  <Skeleton width="48%" height={12} borderRadius={6} />
                </XStack>
              ) : null}
            </YStack>
            {/* The bone is the phone's 44; the box clips it to the button's height where that is 40. */}
            <YStack
              marginTop={12}
              height={LEAD_ACTION_HEIGHT}
              borderRadius={10}
              overflow="hidden"
              testID="today-skeleton-action"
            >
              <Skeleton width="100%" height={44} borderRadius={10} />
            </YStack>
          </>
        ) : null}
      </YStack>
    </XStack>
  );
