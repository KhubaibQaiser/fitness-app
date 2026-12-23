import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { DateTime } from 'luxon';
import { schema as s, type Db, type DbOrTx } from '@gymos/db';

export type NotificationType =
  | 'CHECKIN_DUE'
  | 'CHECKIN_OVERDUE'
  | 'OFF_TRACK'
  | 'RED_FLAG'
  | 'PLAN_NEEDS_REVIEW'
  | 'PLAN_PUBLISHED'
  | 'MILESTONE'
  | 'SYSTEM';

/**
 * The notice types the Inbox draws a row for: the one set behind the unread count, the list and "mark all read"
 * (a hidden kind must never count, take a list slot, or be cleared by mark-all). Keep it equal to
 * INBOX_NOTIFICATION_TYPES in @gymos/contracts (a test checks).
 */
export const INBOX_NOTIFICATION_TYPES = [
  'CHECKIN_DUE',
  'CHECKIN_OVERDUE',
  'OFF_TRACK',
  'RED_FLAG',
  'PLAN_NEEDS_REVIEW',
] as const satisfies readonly NotificationType[];

const inInbox = inArray(s.notifications.type, [...INBOX_NOTIFICATION_TYPES]);

export const notify = async (
  db: DbOrTx,
  input: {
    recipientUserId: string;
    type: NotificationType;
    priority?: 'HIGH' | 'NORMAL';
    payload: Record<string, unknown>;
    deepLink?: string;
  },
): Promise<void> => {
  await db.insert(s.notifications).values({
    recipientUserId: input.recipientUserId,
    type: input.type,
    priority: input.priority ?? 'NORMAL',
    payload: input.payload,
    deepLink: input.deepLink ?? null,
  });
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const uuidIn = (payload: Record<string, unknown>, key: string): string | null => {
  const v = payload[key];
  return typeof v === 'string' && UUID.test(v) ? v : null;
};

/** Calendar days from `scheduledFor` (an ISO date in the outlet's zone) to today there; 0 on the day. */
export const overdueDaysOn = (scheduledFor: string, zone: string, now: DateTime): number =>
  Math.max(
    0,
    Math.floor(
      now.setZone(zone).startOf('day').diff(DateTime.fromISO(scheduledFor, { zone }), 'days').days,
    ),
  );

export type NotificationListRow = typeof s.notifications.$inferSelect & {
  /** The client's name: the payload's, or for a plan-blocked notice (whose payload has none) the client row's. */
  clientName: string | null;
  /** An overdue notice's days overdue today, from its check-in's date (the payload's count goes stale). */
  overdueDays: number | null;
};

/**
 * The latest `limit` notices, newest first (Inbox design 10.2): each with its client's name and, for an overdue
 * check-in, today's count. Clients and check-ins are looked up only inside the recipient's own organizations.
 */
export const listNotifications = async (
  db: Db,
  userId: string,
  limit = 50,
  now: DateTime = DateTime.now(),
): Promise<NotificationListRow[]> => {
  const rows = await db
    .select()
    .from(s.notifications)
    .where(and(eq(s.notifications.recipientUserId, userId), inInbox))
    .orderBy(desc(s.notifications.createdAt))
    .limit(limit);
  const named = (n: (typeof rows)[number]) => typeof n.payload.clientName === 'string';
  const clientIds = [
    ...new Set(rows.filter((n) => !named(n)).flatMap((n) => uuidIn(n.payload, 'clientId') ?? [])),
  ];
  const checkInIds = [
    ...new Set(
      rows
        .filter((n) => n.type === 'CHECKIN_OVERDUE')
        .flatMap((n) => uuidIn(n.payload, 'checkInId') ?? []),
    ),
  ];
  const myOrgs = db
    .select({ orgId: s.memberships.orgId })
    .from(s.memberships)
    .where(and(eq(s.memberships.userId, userId), isNull(s.memberships.revokedAt)));
  const clients =
    clientIds.length === 0
      ? []
      : await db
          .select({ id: s.clients.id, name: s.clients.name })
          .from(s.clients)
          .innerJoin(s.outlets, eq(s.outlets.id, s.clients.outletId))
          .where(and(inArray(s.clients.id, clientIds), inArray(s.outlets.orgId, myOrgs)));
  const checkIns =
    checkInIds.length === 0
      ? []
      : await db
          .select({
            id: s.checkIns.id,
            scheduledFor: s.checkIns.scheduledFor,
            zone: s.outlets.timezone,
          })
          .from(s.checkIns)
          .innerJoin(s.outlets, eq(s.outlets.id, s.checkIns.outletId))
          .where(and(inArray(s.checkIns.id, checkInIds), inArray(s.outlets.orgId, myOrgs)));
  const nameOf = new Map(clients.map((c) => [c.id, c.name]));
  const daysOf = new Map(
    checkIns.map((c) => [c.id, overdueDaysOn(c.scheduledFor, c.zone, now)] as const),
  );
  return rows.map((n) => {
    const clientId = uuidIn(n.payload, 'clientId');
    const checkInId = uuidIn(n.payload, 'checkInId');
    return {
      ...n,
      clientName: named(n)
        ? (n.payload.clientName as string)
        : clientId === null
          ? null
          : (nameOf.get(clientId) ?? null),
      overdueDays:
        n.type === 'CHECKIN_OVERDUE' && checkInId !== null ? (daysOf.get(checkInId) ?? null) : null,
    };
  });
};

export const unreadCount = async (db: Db, userId: string): Promise<number> => {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(s.notifications)
    .where(
      and(eq(s.notifications.recipientUserId, userId), inInbox, isNull(s.notifications.readAt)),
    );
  return row?.n ?? 0;
};

export const markRead = async (db: Db, userId: string, notificationId: string): Promise<void> => {
  await db
    .update(s.notifications)
    .set({ readAt: sql`now()` })
    .where(
      and(eq(s.notifications.id, notificationId), eq(s.notifications.recipientUserId, userId)),
    );
};

export const markAllRead = async (db: Db, userId: string): Promise<void> => {
  await db
    .update(s.notifications)
    .set({ readAt: sql`now()` })
    .where(
      and(eq(s.notifications.recipientUserId, userId), inInbox, isNull(s.notifications.readAt)),
    );
};
