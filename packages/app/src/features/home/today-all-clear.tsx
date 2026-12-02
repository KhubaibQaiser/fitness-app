'use client';

import { Card, Check, Text, TYPE_ROLE_STYLES, XStack, YStack } from '@gymos/ui';
import { formatWeekdayDate } from '../../lib/format';

/** All clear, only when the queue is truly empty: one card with the next due check‑in (choice 11). */
export const TodayAllClear = ({ nextDueOn }: { nextDueOn: string | null }) => (
  <Card role="status">
    <XStack gap="3" alignItems="flex-start">
      <XStack aria-hidden marginTop={2}>
        <Check size={20} color="statusSuccessText" />
      </XStack>
      <YStack flex={1} gap="1">
        <Text {...TYPE_ROLE_STYLES.headline}>All clear</Text>
        <Text {...TYPE_ROLE_STYLES.body} color="fgSecondary">
          No check‑ins, plans or red flags need you right now.
        </Text>
        {nextDueOn === null ? null : (
          <Text {...TYPE_ROLE_STYLES.body} color="fgSecondary">
            {`Next check‑in due ${formatWeekdayDate(nextDueOn)}`}
          </Text>
        )}
      </YStack>
    </XStack>
  </Card>
);
