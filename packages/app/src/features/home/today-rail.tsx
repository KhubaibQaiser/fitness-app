'use client';

import { Card, Text, TYPE_ROLE_STYLES, XStack, YStack } from '@gymos/ui';
import { formatRelativeTime, formatWeekdayDate } from '../../lib/format';
import type { TodayActivity, TodayWeek } from './today-queue';

const activityTitle = (a: TodayActivity) =>
  a.kind === 'PLAN_PUBLISHED' ? `Plan v${a.planVersion ?? 1} published` : 'Client added';
const activityCoach = (a: TodayActivity) =>
  a.coach ? `${a.coach.isViewer ? 'You' : a.coach.name} · ` : '';

/**
 * Desktop rail (4 of 12 columns): the week's check‑ins as a plain bar with numbers, recent activity
 * and the keyboard hint. Week and activity come with task F7.10; until then only the hint shows.
 */
export const TodayRail = ({
  week,
  activity,
  showHint,
}: {
  week: TodayWeek | null;
  activity: readonly TodayActivity[];
  showHint: boolean;
}) => (
  <YStack gap="4">
    {week ? (
      <Card gap="2">
        <Text {...TYPE_ROLE_STYLES.headline} role="heading" aria-level={2}>
          This week
        </Text>
        <XStack justifyContent="space-between">
          <Text {...TYPE_ROLE_STYLES.body}>Check‑ins done</Text>
          <Text {...TYPE_ROLE_STYLES.bodyStrong}>{`${week.done} of ${week.total}`}</Text>
        </XStack>
        <YStack
          height={8}
          borderRadius={4}
          backgroundColor="bgSunken"
          role="img"
          aria-label={`${week.done} of ${week.total} check‑ins done this week`}
        >
          <YStack
            height={8}
            borderRadius={4}
            backgroundColor="actionBg"
            width={`${week.total === 0 ? 0 : Math.round((week.done / week.total) * 100)}%`}
          />
        </YStack>
        <Text {...TYPE_ROLE_STYLES.caption} color="fgSecondary">
          {`${week.total - week.done} still due · the week ends ${formatWeekdayDate(week.endsOn)}`}
        </Text>
      </Card>
    ) : null}
    {activity.length > 0 ? (
      <Card gap="2">
        <Text {...TYPE_ROLE_STYLES.headline} role="heading" aria-level={2}>
          Recent activity
        </Text>
        {activity.map((a) => (
          <YStack key={`${a.kind}:${a.clientId}:${a.at}`}>
            <Text {...TYPE_ROLE_STYLES.bodyStrong}>{activityTitle(a)}</Text>
            <Text {...TYPE_ROLE_STYLES.caption} color="fgSecondary">
              {`${activityCoach(a)}${a.clientName} · ${formatRelativeTime(a.at)}`}
            </Text>
          </YStack>
        ))}
      </Card>
    ) : null}
    {showHint ? (
      <Text {...TYPE_ROLE_STYLES.caption} color="fgSecondary">
        In the list: J K Move · Enter Open · C Start check‑in
      </Text>
    ) : null}
  </YStack>
);
