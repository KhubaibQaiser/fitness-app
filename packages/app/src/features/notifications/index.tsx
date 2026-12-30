'use client';

import {
  Badge,
  Bell,
  Card,
  EmptyState,
  ErrorState,
  GhostButton,
  NotificationRow,
  PageHeader,
  ShieldAlert,
  YStack,
} from '@gymos/ui';
import { useMarkAllRead, useNotifications } from '../../api';
import { useReadsFailed } from '../../lib/use-reads-failed';
import { AppLink } from '../shell/app-link/app-link';
import { AppScreen } from '../shell/app-screen/app-screen';
import { alertRows } from './alert-time';
import { NotificationsSkeleton } from './notifications-skeleton';

const TYPE_LABEL: Record<string, string> = {
  CHECKIN_DUE: 'Check-in due',
  CHECKIN_OVERDUE: 'Check-in overdue',
  OFF_TRACK: 'Off track',
  RED_FLAG: 'Red flag',
  PLAN_NEEDS_REVIEW: 'Plan blocked',
  PLAN_PUBLISHED: 'Plan published',
  MILESTONE: 'Milestone',
  SYSTEM: 'System',
};

export const NotificationsScreen = () => {
  const notifications = useNotifications();
  const hasFailed = useReadsFailed(notifications);
  const markAll = useMarkAllRead();

  if (notifications.isPending) {
    return (
      <AppScreen>
        <NotificationsSkeleton />
      </AppScreen>
    );
  }
  // A failed fetch and an alert time that breaks the contract both get the retry state.
  const alerts =
    hasFailed || notifications.data === undefined ? null : alertRows(notifications.data.items);
  if (!alerts?.ok) {
    return (
      <AppScreen>
        <ErrorState message="Could not load alerts." retry={() => void notifications.refetch()} />
      </AppScreen>
    );
  }
  const items = alerts.rows;

  return (
    <AppScreen>
      <PageHeader
        title="Notifications"
        subtitle="Check-ins, safety flags, plan blocks"
        action={
          items.some(({ alert }) => alert.readAt === null) ? (
            <GhostButton onPress={() => markAll.mutate()}>Mark all read</GhostButton>
          ) : (
            <YStack width={1} height={48} />
          )
        }
      />
      {items.length === 0 ? (
        <EmptyState title="No alerts" hint="Check-in reminders and safety flags land here." />
      ) : (
        <Card padding="2" gap={0}>
          {items.map(({ alert: n, time }) => {
            const clientName =
              typeof n.payload.clientName === 'string' ? n.payload.clientName : null;
            const high = n.priority === 'HIGH';
            const unread = n.readAt === null;
            const body = (
              <NotificationRow
                title={TYPE_LABEL[n.type] ?? n.type}
                time={time}
                {...(clientName !== null ? { subtitle: clientName } : {})}
                unread={unread}
                priority={high ? 'high' : 'normal'}
                icon={
                  high ? (
                    <ShieldAlert size={14} color="danger" />
                  ) : (
                    <Bell size={14} color="coachAccentText" />
                  )
                }
                {...(high ? { trailing: <Badge tone="alert" label="HIGH" /> } : {})}
              />
            );
            return n.deepLink !== null ? (
              <AppLink key={n.id} href={n.deepLink}>
                {body}
              </AppLink>
            ) : (
              <YStack key={n.id}>{body}</YStack>
            );
          })}
        </Card>
      )}
    </AppScreen>
  );
};
