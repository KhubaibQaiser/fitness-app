'use client';

import { Calendar, Card, CircleCheck, Icon, Text, TYPE_ROLE_STYLES, XStack } from '@gymos/ui';
import { formatWeekdayDate } from '../../lib/format/dates';

/**
 * All clear, only when the queue is truly empty (the mock's `.card.clear`): the circle-check above the
 * title, then the next due check‑in with its date in bold (choice 11).
 */
export const TodayAllClear = ({ nextDueOn }: { nextDueOn: string | null }) => (
  <Card role="status" padding={24} gap={6} marginTop={16} alignItems="flex-start">
    <Icon icon={CircleCheck} size={28} color="statusSuccessText" />
    <Text {...TYPE_ROLE_STYLES.title} color="fgPrimary" role="heading" aria-level={2}>
      All clear
    </Text>
    <Text {...TYPE_ROLE_STYLES.body} color="fgSecondary" maxWidth={360}>
      No check‑ins, plans or red flags need you right now.
    </Text>
    {nextDueOn === null ? null : (
      <XStack alignItems="center" gap={8} marginTop={6}>
        <Icon icon={Calendar} size={18} />
        <Text {...TYPE_ROLE_STYLES.body} color="fgPrimary">
          {'Next check‑in due '}
          <Text fontWeight="600" fontVariant={['tabular-nums']}>
            {formatWeekdayDate(nextDueOn)}
          </Text>
        </Text>
      </XStack>
    )}
  </Card>
);
