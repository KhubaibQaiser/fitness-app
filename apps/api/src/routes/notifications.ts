import { createRoute, z } from '@hono/zod-openapi';
import { toStrictIso } from '@gymos/db';
import {
  listNotifications,
  markAllRead,
  markRead,
  unreadCount,
} from '@gymos/modules/notifications';
import { json, type GymosApp } from '../http';
import { type RouteBind } from '../route-bind';
import * as dto from '../schemas';

export const registerNotificationRoutes = (app: GymosApp, bind: RouteBind): void => {
  const { db, authorize } = bind;
  app.openapi(
    createRoute({
      method: 'get',
      path: '/v1/notifications',
      operationId: 'listNotifications',
      responses: {
        200: { description: 'The latest 50 notices, newest first', ...json(dto.notificationList) },
      },
    }),
    async (c) => {
      authorize(c, 'notification.read', { ownerUserId: c.get('principal').userId });
      const rows = await listNotifications(db, c.get('principal').userId);
      // Postgres returns '2026-08-06 10:46:52.235+00', which Hermes parses as Invalid Date (B6).
      const items = rows.map((n) => ({
        id: n.id,
        type: n.type,
        priority: n.priority,
        payload: n.payload,
        deepLink: n.deepLink,
        clientName: n.clientName,
        overdueDays: n.overdueDays,
        createdAt: toStrictIso(n.createdAt),
        readAt: n.readAt === null ? null : toStrictIso(n.readAt),
      }));
      return c.json({ items }, 200);
    },
  );

  app.openapi(
    createRoute({
      method: 'get',
      path: '/v1/notifications/unread-count',
      operationId: 'unreadCount',
      responses: {
        200: { description: 'Unread count', ...json(z.object({ count: z.number() })) },
      },
    }),
    async (c) => c.json({ count: await unreadCount(db, c.get('principal').userId) }),
  );

  app.openapi(
    createRoute({
      method: 'post',
      path: '/v1/notifications/{id}/read',
      operationId: 'markNotificationRead',
      request: { params: dto.idParam },
      responses: { 200: { description: 'Marked', ...json(dto.okResponse) } },
    }),
    async (c) => {
      await markRead(db, c.get('principal').userId, c.req.valid('param').id);
      return c.json({ ok: true });
    },
  );

  app.openapi(
    createRoute({
      method: 'post',
      path: '/v1/notifications/read-all',
      operationId: 'markAllNotificationsRead',
      responses: { 200: { description: 'Marked', ...json(dto.okResponse) } },
    }),
    async (c) => {
      await markAllRead(db, c.get('principal').userId);
      return c.json({ ok: true });
    },
  );
};
