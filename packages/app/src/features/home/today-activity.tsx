'use client';

import type { TodayActivity as Activity } from '@gymos/contracts';
import { Card, Check, Icon, ListRow, Text, TYPE_ROLE_STYLES, UserPlus, YStack } from '@gymos/ui';
import { formatRelativeTime } from '../../lib/format';

const title = (a: Activity) =>
  a.kind === 'PLAN_PUBLISHED' ? `Plan v${a.planVersion ?? 1} published` : 'Client added';
/** On "All coaches" the API names each event's coach. */
const coach = (a: Activity) => (a.coach ? `${a.coach.isViewer ? 'You' : a.coach.name} · ` : '');

/**
 * The rail's "Recent activity" (the mock's `.card.flush`): the heading inside the card, then the kit's
 * list rows with a hairline between them, each a link to its client. The heading sits inside the card,
 * so this is a Card and not a RowGroup, which holds rows only.
 */
export const TodayActivity = ({
  activity,
  open,
}: {
  activity: readonly Activity[];
  open: (href: string) => void;
}) => (
  <Card padding={0} gap={0} overflow="hidden">
    <YStack paddingHorizontal={16} paddingTop={16} paddingBottom={4}>
      <Text {...TYPE_ROLE_STYLES.headline} color="fgPrimary" role="heading" aria-level={2}>
        Recent activity
      </Text>
    </YStack>
    <YStack role="list" aria-label="Recent activity">
      {activity.map((a, i) => (
        <YStack
          key={`${a.kind}:${a.clientId}:${a.at}`}
          role="listitem"
          {...(i > 0 ? { borderTopWidth: 1, borderTopColor: 'borderSubtle' } : {})}
        >
          <ListRow
            title={title(a)}
            subtitle={`${coach(a)}${a.clientName} · ${formatRelativeTime(a.at)}`}
            leading={<Icon icon={a.kind === 'PLAN_PUBLISHED' ? Check : UserPlus} />}
            onPress={() => open(`/clients/${a.clientId}`)}
          />
        </YStack>
      ))}
    </YStack>
  </Card>
);
