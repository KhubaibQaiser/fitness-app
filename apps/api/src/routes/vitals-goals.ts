import { createRoute } from '@hono/zod-openapi';
import {
  createGoal,
  getGoal,
  listGoals,
  listVitals,
  measuredAtForClient,
  saveActiveGoal,
  saveVitals,
  setGoalStatus,
  todayForClient,
} from '@gymos/modules/coaching';
import {
  getActiveProfile,
  newUnknownRestrictions,
  previewProfile,
  putProfile,
} from '@gymos/modules/nutrition';
import { requireDatesInRange } from '../date-limits';
import { json, jsonBody, problemDocs, type GymosApp } from '../http';
import {
  ProblemError,
  targetWeightTooLow,
  unknownFoodRuleCode,
  validationProblem,
} from '../problems';
import { notFound } from '../rbac-http';
import { type RouteBind } from '../route-bind';
import * as dto from '../schemas';

const unknownRestrictionsProblem = (unknown: { index: number; code: string }[]): ProblemError =>
  validationProblem(
    unknown.map(({ index, code }) => ({
      path: ['restrictions', index, 'code'],
      message: unknownFoodRuleCode(code),
    })),
  );

export const registerVitalsGoalRoutes = (app: GymosApp, bind: RouteBind): void => {
  const { db, authorizeClient, asCoach, requireCoachId, resolveTenantManifest, idempotent } = bind;
  app.openapi(
    createRoute({
      method: 'get',
      path: '/v1/clients/{clientId}/vitals',
      operationId: 'listVitals',
      request: { params: dto.clientIdParam },
      responses: {
        200: {
          description:
            "Vitals history (desc). Each item's recordedOn is its day (YYYY-MM-DD) in the client's outlet.",
          ...json(dto.objectList),
        },
      },
    }),
    async (c) => {
      const { clientId } = c.req.valid('param');
      await authorizeClient(c, 'vitals.read', clientId);
      return c.json({ items: await listVitals(db, clientId) });
    },
  );

  app.openapi(
    createRoute({
      method: 'post',
      path: '/v1/clients/{clientId}/vitals',
      operationId: 'recordVitals',
      request: { params: dto.clientIdParam, body: jsonBody(dto.newVitalsBody) },
      responses: {
        200: { description: 'Recorded vitals', ...json(dto.anyObject) },
        ...problemDocs(422),
      },
    }),
    async (c) => {
      const { clientId } = c.req.valid('param');
      await authorizeClient(c, 'vitals.write', clientId);
      const coach = asCoach(c.get('principal'));
      const saved = await idempotent(c, async (markSaved) => {
        const { recordedOn, ...vitals } = c.req.valid('json');
        await requireDatesInRange({ recordedOn: { path: ['recordedOn'], value: recordedOn } }, () =>
          todayForClient(db, clientId),
        );
        const input = {
          ...vitals,
          ...(recordedOn === undefined
            ? {}
            : { recordedAt: await measuredAtForClient(db, clientId, recordedOn) }),
        };
        return saveVitals(db, coach, clientId, input, markSaved);
      });
      return c.json(saved, 200);
    },
  );

  // ---- dietary profile --------------------------------------------------------------
  app.openapi(
    createRoute({
      method: 'get',
      path: '/v1/clients/{clientId}/dietary-profile',
      operationId: 'getDietaryProfile',
      request: { params: dto.clientIdParam },
      responses: { 200: { description: 'Active profile or null', ...json(dto.anyObject) } },
    }),
    async (c) => {
      const { clientId } = c.req.valid('param');
      await authorizeClient(c, 'dietary.read', clientId);
      return c.json({ profile: await getActiveProfile(db, clientId) });
    },
  );

  app.openapi(
    createRoute({
      method: 'put',
      path: '/v1/clients/{clientId}/dietary-profile',
      operationId: 'putDietaryProfile',
      request: { params: dto.clientIdParam, body: jsonBody(dto.putDietaryBody) },
      responses: {
        200: {
          description: 'New profile version + immediate plan re-validation result',
          ...json(dto.anyObject),
        },
        ...problemDocs(409, 422),
      },
    }),
    async (c) => {
      const { clientId } = c.req.valid('param');
      await authorizeClient(c, 'dietary.write', clientId);
      const { restrictions, version } = c.req.valid('json');
      const result = await putProfile(
        db,
        asCoach(c.get('principal')),
        clientId,
        restrictions,
        version,
      );
      if (!result.ok) {
        if (result.error.code === 'UNKNOWN_RESTRICTIONS') {
          throw unknownRestrictionsProblem(result.error.unknown);
        }
        throw new ProblemError(
          409,
          result.error.code,
          "The client's allergies or food rules changed while this was open",
        );
      }
      return c.json(result.value);
    },
  );

  app.openapi(
    createRoute({
      method: 'post',
      path: '/v1/clients/{clientId}/dietary-profile/preview',
      operationId: 'previewDietaryProfile',
      request: { params: dto.clientIdParam, body: jsonBody(dto.previewDietaryBody) },
      responses: {
        200: {
          description: 'What saving this body would flag, without writing anything',
          ...json(dto.dietaryPreviewResponse),
        },
        ...problemDocs(403, 404, 422),
      },
    }),
    async (c) => {
      const { clientId } = c.req.valid('param');
      // Only someone who can save can preview a save: the PUT's action and its coach requirement.
      await authorizeClient(c, 'dietary.write', clientId);
      requireCoachId(c.get('principal'));
      const { restrictions } = c.req.valid('json');
      const stored = (await getActiveProfile(db, clientId))?.restrictions ?? [];
      const unknown = newUnknownRestrictions(restrictions, stored);
      if (unknown.length > 0) throw unknownRestrictionsProblem(unknown);
      return c.json(await previewProfile(db, clientId, restrictions), 200);
    },
  );

  // ---- goals ---------------------------------------------------------------------------
  app.openapi(
    createRoute({
      method: 'put',
      path: '/v1/clients/{clientId}/goal',
      operationId: 'saveActiveGoal',
      request: { params: dto.clientIdParam, body: jsonBody(dto.saveActiveGoalBody) },
      responses: {
        200: { description: 'Saved active goal with Layer-1 targets', ...json(dto.anyObject) },
        ...problemDocs(404, 422),
      },
    }),
    async (c) => {
      const { clientId } = c.req.valid('param');
      await authorizeClient(c, 'goal.manage', clientId);
      const coach = asCoach(c.get('principal'));
      const saved = await idempotent(c, async (markSaved) => {
        const tenant = await resolveTenantManifest(c.get('principal'));
        const result = await saveActiveGoal(
          db,
          coach,
          clientId,
          c.req.valid('json'),
          tenant,
          markSaved,
        );
        if (!result.ok) {
          if (result.error.code === 'CLIENT_NOT_FOUND') {
            throw new ProblemError(404, 'NOT_FOUND', 'Client not found');
          }
          if (result.error.code === 'TARGET_WEIGHT_TOO_LOW')
            throw targetWeightTooLow(['targetWeightKg']);
          throw new ProblemError(
            422,
            result.error.code,
            'Goal cannot be saved',
            JSON.stringify(result.error),
          );
        }
        return result.value;
      });
      return c.json(saved, 200);
    },
  );

  app.openapi(
    createRoute({
      method: 'get',
      path: '/v1/clients/{clientId}/goals',
      operationId: 'listGoals',
      request: { params: dto.clientIdParam },
      responses: { 200: { description: 'Goals (desc)', ...json(dto.objectList) } },
    }),
    async (c) => {
      const { clientId } = c.req.valid('param');
      await authorizeClient(c, 'goal.read', clientId);
      return c.json({ items: await listGoals(db, clientId) });
    },
  );

  app.openapi(
    createRoute({
      method: 'post',
      path: '/v1/clients/{clientId}/goals',
      operationId: 'createGoal',
      request: { params: dto.clientIdParam, body: jsonBody(dto.createGoalBody) },
      responses: {
        200: { description: 'Created goal with Layer-1 targets', ...json(dto.anyObject) },
        ...problemDocs(404, 422),
      },
    }),
    async (c) => {
      const { clientId } = c.req.valid('param');
      await authorizeClient(c, 'goal.manage', clientId);
      const coach = asCoach(c.get('principal'));
      const saved = await idempotent(c, async (markSaved) => {
        const body = c.req.valid('json');
        await requireDatesInRange(
          { targetDate: { path: ['targetDate'], value: body.targetDate } },
          () => todayForClient(db, clientId),
        );
        const tenant = await resolveTenantManifest(c.get('principal'));
        const result = await createGoal(db, coach, clientId, body, tenant, markSaved);
        if (!result.ok) {
          if (result.error.code === 'CLIENT_NOT_FOUND') {
            throw new ProblemError(404, 'NOT_FOUND', 'Client not found');
          }
          if (result.error.code === 'TARGET_WEIGHT_TOO_LOW')
            throw targetWeightTooLow(['targetWeightKg']);
          throw new ProblemError(
            422,
            result.error.code,
            'Goal cannot be created',
            JSON.stringify(result.error),
          );
        }
        return result.value;
      });
      return c.json(saved, 200);
    },
  );

  app.openapi(
    createRoute({
      method: 'patch',
      path: '/v1/goals/{id}',
      operationId: 'setGoalStatus',
      request: { params: dto.idParam, body: jsonBody(dto.goalStatusBody) },
      responses: {
        200: { description: 'Updated goal', ...json(dto.anyObject) },
        ...problemDocs(404),
      },
    }),
    async (c) => {
      const { id } = c.req.valid('param');
      const goal = await getGoal(db, id);
      if (!goal) throw notFound();
      await authorizeClient(c, 'goal.manage', goal.clientId);
      const updated = await setGoalStatus(
        db,
        asCoach(c.get('principal')),
        id,
        c.req.valid('json').status,
      );
      if (!updated) throw new ProblemError(404, 'NOT_FOUND', 'Goal not found');
      return c.json(updated);
    },
  );
};
