'use client';

import type { ReactNode } from 'react';
import { Text, TYPE_ROLE_STYLES, XStack } from '@gymos/ui';

/**
 * A group's heading, above its card (the mock's `.ghead`): the title in the headline role, the count
 * quieter, a note or Show all trailing. The gap between groups is the list's, outside this element, so
 * the heading's box is the same when it becomes the first (motion.md §5.1: its snapshot must not change).
 */
export const TodayGroupHeading = ({
  title,
  count,
  note,
  action,
}: {
  title: string;
  count: number;
  note?: string;
  action?: ReactNode;
}) => (
  <XStack
    alignItems="baseline"
    justifyContent="space-between"
    gap={12}
    minHeight={22}
    // Show all's 44 px target reaches under the heading; 12 px keeps it clear of the first row's link.
    marginBottom={action ? 12 : 8}
  >
    <Text {...TYPE_ROLE_STYLES.headline} color="fgPrimary" role="heading" aria-level={2}>
      {title}
      <Text color="fgSecondary">{` · ${count}`}</Text>
    </Text>
    {note === undefined ? null : (
      <Text {...TYPE_ROLE_STYLES.caption} color="fgSecondary">
        {note}
      </Text>
    )}
    {action === undefined ? null : (
      // A box of the heading's own line, out of the baseline group: the 44 px target overflows it above
      // and below, so the row is 22 with and without it (Yoga counted the button despite negative margins).
      <XStack height={22} alignSelf="center" alignItems="center" testID="today-heading-action">
        {action}
      </XStack>
    )}
  </XStack>
);
