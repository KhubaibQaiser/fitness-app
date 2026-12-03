'use client';

import type { ReactNode } from 'react';
import { Text, TYPE_ROLE_STYLES, XStack } from '@gymos/ui';

/**
 * A group's heading, above its card (the mock's `.ghead`): the title in the headline role, the count
 * quieter, a note or Show all trailing. Groups sit 24 px apart, 20 on phones; the heading carries that
 * gap, since the list keeps headings and cards as siblings so each can move (motion.md §5.1).
 */
export const TodayGroupHeading = ({
  title,
  count,
  first,
  note,
  action,
}: {
  title: string;
  count: number;
  first: boolean;
  note?: string;
  action?: ReactNode;
}) => (
  <XStack
    alignItems="baseline"
    justifyContent="space-between"
    gap="3"
    minHeight={22}
    // From 744 px, the mock's only breakpoint (`md` is 768).
    marginTop={first ? 0 : '5 tablet:6 desktop:6'}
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
    {action}
  </XStack>
);
