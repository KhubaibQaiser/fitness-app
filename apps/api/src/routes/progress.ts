import { createRoute } from '@hono/zod-openapi';
import { type Action } from '@gymos/core/rbac';
import { getProgressSeries, listPlanResults } from '@gymos/modules/coaching';
import { json, problemDocs, type GymosApp } from '../http';
import { notFound } from '../rbac-http';
import { type RouteBind } from '../route-bind';
import * as dto from '../schemas';

/** The series shows check-ins, their weights and other vitals, plan publishes and the goal. */
const PROGRESS_READS: readonly Action[] = ['checkin.read', 'vitals.read', 'plan.read', 'goal.read'];

export const registerProgressRoutes = (app: GymosApp, bind: RouteBind): void => {
  const { db, authorizeClient, resolveTenantManifest } = bind;
  app.openapi(
    createRoute({
      method: 'get',
      path: '/v1/clients/{clientId}/progress',
      operationId: 'getClientProgress',
      request: { params: dto.clientIdParam },
      responses: {
        200: {
          description: 'Check-ins, vitals and plan publishes on one time axis, with the goal',
          ...json(dto.progressResponse),
        },
        ...problemDocs(404),
      },
    }),
    async (c) => {
      const { clientId } = c.req.valid('param');
      // All or nothing: a role missing any one of the reads gets the 404 of a missing client.
      await Promise.all(PROGRESS_READS.map((action) => authorizeClient(c, action, clientId)));
      const series = await getProgressSeries(db, clientId);
      if (series === null) throw notFound();
      return c.json(series, 200);
    },
  );

  app.openapi(
    createRoute({
      method: 'get',
      path: '/v1/clients/{clientId}/meal-plans/results',
      operationId: 'listPlanResults',
      request: { params: dto.clientIdParam },
      responses: {
        200: {
          description: 'How each published version went, newest first',
          ...json(dto.planResultList),
        },
        ...problemDocs(404),
      },
    }),
    async (c) => {
      const { clientId } = c.req.valid('param');
      await Promise.all(PROGRESS_READS.map((action) => authorizeClient(c, action, clientId)));
      const items = await listPlanResults(
        db,
        clientId,
        await resolveTenantManifest(c.get('principal')),
      );
      if (items === null) throw notFound();
      return c.json({ items }, 200);
    },
  );
};
