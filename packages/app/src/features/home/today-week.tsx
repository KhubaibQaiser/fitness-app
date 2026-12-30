'use client';

import type { TodayWeek as Week } from '@gymos/contracts';
import { Card, Text, TYPE_ROLE_STYLES, XStack, YStack } from '@gymos/ui';
import { formatWeekdayDate } from '../../lib/format/dates';

/** The rail's "This week" card: check‑ins done as a number and a plain bar (the mock's `.wk-row`, `.wk-bar`). */
export const TodayWeek = ({ week, allClear }: { week: Week; allClear: boolean }) => (
  <Card gap={0}>
    <Text {...TYPE_ROLE_STYLES.headline} color="fgPrimary" role="heading" aria-level={2}>
      This week
    </Text>
    <XStack
      alignItems="baseline"
      justifyContent="space-between"
      gap={12}
      marginTop={12}
      marginBottom={8}
    >
      <Text {...TYPE_ROLE_STYLES.body} color="fgSecondary">
        Check‑ins done
      </Text>
      <Text {...TYPE_ROLE_STYLES.statMedium} color="fgPrimary">
        {week.done}
        <Text color="fgSecondary">{` of ${week.total}`}</Text>
      </Text>
    </XStack>
    <YStack
      height={8}
      borderRadius={999}
      overflow="hidden"
      backgroundColor="bgHover"
      role="img"
      aria-label={`${week.done} of ${week.total} check‑ins done this week`}
    >
      <YStack
        height={8}
        borderRadius={999}
        backgroundColor="accentAquaStrong"
        width={`${week.total === 0 ? 0 : Math.round((week.done / week.total) * 100)}%`}
      />
    </YStack>
    <Text {...TYPE_ROLE_STYLES.caption} color="fgSecondary" marginTop={8}>
      {`${week.total - week.done} ${allClear ? 'due later this week' : 'still due'} · the week ends ${formatWeekdayDate(week.endsOn)}`}
    </Text>
  </Card>
);
