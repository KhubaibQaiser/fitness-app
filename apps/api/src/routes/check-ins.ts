import { createRoute, type z } from '@hono/zod-openapi';
import {
  completeCheckIn,
  getCheckIn,
  getCheckInDetail,
  listCheckIns,
  nextDueCheckIns,
  updateAndRerunCheckIn,
} from '@gymos/modules/coaching';
import {
  diffPlanItems,
  foodsById,
  generatePlan,
  getPlanWithItems,
  listPlans,
} from '@gymos/modules/nutrition';
import { json, problemDocs, type GymosApp } from '../http';
import { foodRulesChanged, ProblemError, validationProblem } from '../problems';
import { allClientsScope, authorizeList, notFound } from '../rbac-http';
import { type RouteBind } from '../route-bind';
import * as dto from '../schemas';

/** Required, so a request without a body is validated too, not passed on as `{}`. */
const checkInBody = { ...json(dto.completeCheckInBody), required: true };
const updateBody = { ...json(dto.updateCheckInBody), required: true };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

/**
 * Rulings O9: weight and adherence are required. When either is missing, the title says so as a
 * sentence, because the pre-revamp form prints `code: title` until S07 replaces it.
 */
const checkInBodyHook = (
  result: { target: string } & ({ success: true } | { success: false; error: z.ZodError }),
): undefined => {
  if (result.success) return undefined;
  // The validator hands the hook the raw body as `data` beside the error.
  const body: unknown = 'data' in result ? result.data : undefined;
  const missing =
    result.target === 'json' &&
    (!isRecord(body) ||
      body.adherenceRating == null ||
      !isRecord(body.vitals) ||
      (body.vitals.weightKg == null &&
        result.error.issues.some(({ path }) => path.at(-1) === 'weightKg')));
  throw validationProblem(
    result.error.issues,
    missing ? "Enter today's weight and the week's adherence" : undefined,
  );
};

export const registerCheckInRoutes = (app: GymosApp, bind: RouteBind): void => {
  const { db, authorizeClient, asCoach, resolveTenantManifest, resolveAiConfig, idempotent } = bind;
  app.openapi(
    createRoute({
      method: 'get',
      path: '/v1/check-ins',
      operationId: 'listDueCheckIns',
      responses: {
        200: { description: 'Due check-ins across the roster', ...json(dto.objectList) },
      },
    }),
    async (c) => {
      authorizeList(c, 'checkin.read');
      return c.json({
        items: await nextDueCheckIns(db, { scope: allClientsScope(c.get('principal')) }),
      });
    },
  );

  app.openapi(
    createRoute({
      method: 'get',
      path: '/v1/clients/{clientId}/check-ins',
      operationId: 'listClientCheckIns',
      request: { params: dto.clientIdParam },
      responses: { 200: { description: 'Check-in history (desc)', ...json(dto.objectList) } },
    }),
    async (c) => {
      const { clientId } = c.req.valid('param');
      await authorizeClient(c, 'checkin.read', clientId);
      return c.json({ items: await listCheckIns(db, clientId) });
    },
  );

  app.openapi(
    createRoute({
      method: 'post',
      path: '/v1/clients/{clientId}/check-ins',
      operationId: 'completeCheckIn',
      request: { params: dto.clientIdParam, body: checkInBody },
      responses: {
        200: { description: 'Adaptive-engine verdict', ...json(dto.anyObject) },
        ...problemDocs(404, 409, 422),
      },
    }),
    async (c) => {
      const { clientId } = c.req.valid('param');
      await authorizeClient(c, 'checkin.write', clientId);
      const coach = asCoach(c.get('principal'));
      const saved = await idempotent(c, async (markSaved) => {
        const result = await completeCheckIn(db, coach, clientId, c.req.valid('json'), markSaved);
        if (!result.ok) {
          if (result.error.code === 'CLIENT_NOT_FOUND') {
            throw new ProblemError(404, 'NOT_FOUND', 'Client not found');
          }
          if (result.error.code === 'NOT_FOUND') {
            throw new ProblemError(404, 'NOT_FOUND', 'Check-in not found');
          }
          if (result.error.code === 'CHECKIN_ALREADY_COMPLETED') {
            throw new ProblemError(409, result.error.code, 'This check-in was already completed');
          }
          throw new ProblemError(422, result.error.code, 'Check-in cannot be completed');
        }
        return result.value;
      });
      return c.json(saved, 200);
    },
    checkInBodyHook,
  );

  app.openapi(
    createRoute({
      method: 'get',
      path: '/v1/check-ins/{id}',
      operationId: 'getCheckIn',
      request: { params: dto.idParam },
      responses: {
        200: { description: 'Check-in detail', ...json(dto.anyObject) },
        ...problemDocs(404),
      },
    }),
    async (c) => {
      const detail = await getCheckInDetail(db, c.req.valid('param').id);
      if (!detail) throw notFound();
      await authorizeClient(c, 'checkin.read', detail.clientId);
      return c.json(detail);
    },
  );

  app.openapi(
    createRoute({
      method: 'patch',
      path: '/v1/check-ins/{id}',
      operationId: 'updateCheckIn',
      request: { params: dto.idParam, body: updateBody },
      responses: {
        200: { description: 'Re-run adaptive-engine verdict', ...json(dto.anyObject) },
        ...problemDocs(404, 422),
      },
    }),
    async (c) => {
      const { id } = c.req.valid('param');
      const existing = await getCheckIn(db, id);
      if (!existing) throw notFound();
      await authorizeClient(c, 'checkin.write', existing.clientId);

      const result = await updateAndRerunCheckIn(
        db,
        asCoach(c.get('principal')),
        id,
        c.req.valid('json'),
      );
      if (!result.ok) {
        if (result.error.code === 'NOT_FOUND' || result.error.code === 'CLIENT_NOT_FOUND') {
          throw new ProblemError(404, 'NOT_FOUND', 'Check-in not found');
        }
        if (result.error.code === 'WEIGHT_REQUIRED') {
          throw new ProblemError(422, result.error.code, "Enter today's weight");
        }
        throw new ProblemError(422, result.error.code, 'Check-in cannot be updated');
      }
      return c.json(result.value);
    },
    checkInBodyHook,
  );

  app.openapi(
    createRoute({
      method: 'post',
      path: '/v1/check-ins/{id}/apply',
      operationId: 'applyAdjustment',
      request: { params: dto.idParam, body: json(dto.applyAdjustmentBody) },
      responses: {
        200: { description: 'New draft plan + diff vs published', ...json(dto.anyObject) },
        ...problemDocs(404, 409),
        422: {
          description:
            'Problem details. BLOCKED_REQUIRES_OVERRIDE: the client is under 16, pregnant or has a medical restriction (detail names which), so `override` is needed. NOT_ADJUSTABLE: the check-in has no new targets. Otherwise the plan could not be made, or an invalid body.',
          ...json(dto.problem),
        },
      },
    }),
    async (c) => {
      const checkIn = await getCheckIn(db, c.req.valid('param').id);
      if (!checkIn) throw notFound();
      await authorizeClient(c, 'plan.generate', checkIn.clientId);
      const coach = asCoach(c.get('principal'));

      const saved = await idempotent(c, async (markSaved) => {
        const { override } = c.req.valid('json');
        const verdict = checkIn.engineOutput as { type?: string; newTargets?: unknown } | null;
        if (verdict?.type !== 'ADJUST_TARGETS' || verdict.newTargets === undefined) {
          throw new ProblemError(422, 'NOT_ADJUSTABLE', 'This check-in has no adjustment to apply');
        }

        const plans = await listPlans(db, checkIn.clientId);
        const publishedSummary = plans.find((plan) => plan.status === 'PUBLISHED');
        const beforePlan = publishedSummary
          ? await getPlanWithItems(db, publishedSummary.id)
          : null;

        const liveSummary =
          publishedSummary ?? plans.find((plan) => plan.status === 'NEEDS_REVIEW');
        const mealCount = liveSummary?.mealCount;

        const tenant = await resolveTenantManifest(c.get('principal'));
        const generated = await generatePlan(db, coach, tenant, checkIn.clientId, {
          kind: 'ADJUSTMENT',
          targetsOverride: verdict.newTargets as dto.MacroTargets,
          checkInId: checkIn.id,
          ai: resolveAiConfig(tenant),
          markSaved,
          ...(mealCount ? { mealCount } : {}),
          ...(override === undefined ? {} : { override }),
        });
        if (!generated.ok) {
          if (generated.error.code === 'FOOD_RULES_CHANGED') throw foodRulesChanged();
          if (generated.error.code === 'QUOTA_EXCEEDED') {
            throw new ProblemError(
              429,
              'QUOTA_EXCEEDED',
              'Monthly plan generation quota exceeded',
              `used ${generated.error.used} of ${generated.error.limit}`,
            );
          }
          throw new ProblemError(
            422,
            generated.error.code,
            'Adjustment generation failed',
            generated.error.code === 'BLOCKED_REQUIRES_OVERRIDE'
              ? generated.error.reasons.join(', ')
              : JSON.stringify(generated.error),
          );
        }

        const names = await foodsById(db, [
          ...new Set([...(beforePlan?.items ?? []), ...generated.value.items].map((i) => i.foodId)),
        ]);
        const diff = beforePlan
          ? diffPlanItems(
              beforePlan.items,
              generated.value.items,
              new Map([...names].map(([id, f]) => [id, f.name])),
            )
          : [];

        return { plan: generated.value.plan, items: generated.value.items, diff };
      });
      return c.json(saved, 200);
    },
  );
};
