import { createRoute, z } from '@hono/zod-openapi';
import { type ReligiousCode } from '@gymos/core/nutrition';
import {
  diffAgainstLive,
  discardPlan,
  generatePlan,
  getActiveProfile,
  getDietPlanPdfData,
  getPlanWithItems,
  listFoods,
  listPlans,
  patchPlan,
  planDrift,
  planFiberByOption,
  planRestrictionCheck,
  publishPlan,
  regenerateMeal,
  replaceMeals,
  type GenerateError,
  type ReplaceMealsError,
} from '@gymos/modules/nutrition';
import { dietPlanFilename, renderDietPlanPdf } from '../diet-plan-pdf';
import { json, jsonBody, problemDocs, type GymosApp } from '../http';
import { foodRulesChanged, planChanged, ProblemError } from '../problems';
import { authorizeList, notFound } from '../rbac-http';
import { type RouteBind } from '../route-bind';
import * as dto from '../schemas';

const generateProblem = (error: GenerateError | ReplaceMealsError): ProblemError => {
  if (error.code === 'BLOCKED_REQUIRES_OVERRIDE') {
    return new ProblemError(
      403,
      'BLOCKED_REQUIRES_OVERRIDE',
      'Safety gate: coach override with reason required',
      error.reasons.join(', '),
    );
  }
  if (error.code === 'FOOD_RULES_CHANGED') return foodRulesChanged();
  if (error.code === 'QUOTA_EXCEEDED') {
    return new ProblemError(
      429,
      'QUOTA_EXCEEDED',
      'Monthly plan generation quota exceeded',
      `used ${error.used} of ${error.limit}`,
    );
  }
  return new ProblemError(422, error.code, 'Plan generation failed', JSON.stringify(error));
};

const FOOD_RULE_TITLES: Record<ReligiousCode, string> = {
  halal: "This food is not recorded as halal, and the client's rules ask for halal",
  vegetarian: "This food is not recorded as vegetarian, and the client's rules ask for vegetarian",
  vegan: "This food is not recorded as vegan, and the client's rules ask for vegan",
  no_beef: "This food contains beef, which the client's rules leave out",
  no_pork: "This food contains pork, which the client's rules leave out",
  no_alcohol: "This food contains alcohol, which the client's rules leave out",
};

export const registerPlanRoutes = (app: GymosApp, bind: RouteBind): void => {
  const { db, authorizeClient, asCoach, resolveTenantManifest, resolveAiConfig, idempotent } = bind;
  app.openapi(
    createRoute({
      method: 'get',
      path: '/v1/foods',
      operationId: 'listFoods',
      request: {
        query: z.object({
          q: z.string().optional(),
          group: z.string().optional(),
          clientId: z.uuid().optional().openapi({
            description: "Adds brokenRule to every food, from this client's dietary profile.",
          }),
        }),
      },
      responses: {
        200: { description: 'Food catalog', ...json(dto.foodList) },
        ...problemDocs(404),
      },
    }),
    async (c) => {
      authorizeList(c, 'foods.read');
      const { q, group, clientId } = c.req.valid('query');
      if (clientId !== undefined) await authorizeClient(c, 'dietary.read', clientId);
      const profile = clientId === undefined ? null : await getActiveProfile(db, clientId);
      return c.json(
        {
          items: await listFoods(db, {
            ...(q !== undefined ? { q } : {}),
            ...(group !== undefined ? { group } : {}),
            ...(clientId !== undefined ? { restrictions: profile?.restrictions ?? [] } : {}),
          }),
        },
        200,
      );
    },
  );

  app.openapi(
    createRoute({
      method: 'get',
      path: '/v1/clients/{clientId}/meal-plans',
      operationId: 'listPlans',
      request: { params: dto.clientIdParam },
      responses: {
        200: { description: 'Plan versions, newest first', ...json(dto.planVersionList) },
        ...problemDocs(404),
      },
    }),
    async (c) => {
      const { clientId } = c.req.valid('param');
      await authorizeClient(c, 'plan.read', clientId);
      return c.json({ items: await listPlans(db, clientId) }, 200);
    },
  );

  app.openapi(
    createRoute({
      method: 'get',
      path: '/v1/meal-plans/{id}',
      operationId: 'getPlan',
      request: { params: dto.idParam },
      responses: {
        200: { description: 'Plan with items', ...json(dto.planWithItems) },
        ...problemDocs(404),
      },
    }),
    async (c) => {
      const result = await getPlanWithItems(db, c.req.valid('param').id);
      if (!result) throw notFound();
      await authorizeClient(c, 'plan.read', result.plan.clientId);
      return c.json(result, 200);
    },
  );

  app.openapi(
    createRoute({
      method: 'get',
      path: '/v1/meal-plans/{id}/drift',
      operationId: 'getPlanDrift',
      request: { params: dto.idParam },
      responses: {
        200: {
          description: "Each meal's options against the meal's share of the plan's energy",
          ...json(dto.planDriftResponse),
        },
        ...problemDocs(404),
      },
    }),
    async (c) => {
      const { id } = c.req.valid('param');
      const result = await getPlanWithItems(db, id);
      if (!result) throw notFound();
      await authorizeClient(c, 'plan.read', result.plan.clientId);
      const [{ aiConfig }, fiberByOption, { ruleConflicts, ...allergens }] = await Promise.all([
        resolveTenantManifest(c.get('principal')),
        planFiberByOption(db, id),
        planRestrictionCheck(db, result.plan, result.items),
      ]);
      const drift = planDrift(result.plan, result.items, aiConfig, fiberByOption);
      return c.json({ planId: id, ...drift, allergens, ruleConflicts }, 200);
    },
  );

  app.openapi(
    createRoute({
      method: 'get',
      path: '/v1/meal-plans/{id}/diff',
      operationId: 'getPlanDiff',
      request: { params: dto.idParam },
      responses: {
        200: {
          description: "Changes from the client's live version",
          ...json(dto.planDiffResponse),
        },
        ...problemDocs(404),
      },
    }),
    async (c) => {
      const result = await getPlanWithItems(db, c.req.valid('param').id);
      if (!result) throw notFound();
      await authorizeClient(c, 'plan.read', result.plan.clientId);
      return c.json(await diffAgainstLive(db, result.plan, result.items), 200);
    },
  );

  app.openapi(
    createRoute({
      method: 'post',
      path: '/v1/clients/{clientId}/meal-plans/generate',
      operationId: 'generatePlan',
      request: { params: dto.clientIdParam, body: jsonBody(dto.generateBody) },
      responses: {
        200: { description: 'Draft plan with items', ...json(dto.anyObject) },
        ...problemDocs(403, 404, 409, 422, 429),
      },
    }),
    async (c) => {
      const { clientId } = c.req.valid('param');
      await authorizeClient(c, 'plan.generate', clientId);
      const coach = asCoach(c.get('principal'));
      return idempotent(c, async (markSaved) => {
        const body = c.req.valid('json');
        const existing = await listPlans(db, clientId);
        const tenant = await resolveTenantManifest(c.get('principal'));
        const result = await generatePlan(db, coach, tenant, clientId, {
          kind: existing.length > 0 ? 'ADJUSTMENT' : 'INITIAL',
          ai: resolveAiConfig(tenant),
          mealCount: body.mealCount,
          markSaved,
          ...(body.title !== undefined ? { title: body.title } : {}),
          ...(body.override !== undefined ? { override: body.override } : {}),
          ...(body.idempotencyKey !== undefined ? { idempotencyKey: body.idempotencyKey } : {}),
        });
        if (!result.ok) {
          if (result.error.code === 'CLIENT_NOT_FOUND') {
            throw new ProblemError(404, 'NOT_FOUND', 'Client not found');
          }
          throw generateProblem(result.error);
        }
        return c.json(result.value, 200);
      });
    },
  );

  app.openapi(
    createRoute({
      method: 'get',
      path: '/v1/meal-plans/{id}/diet-plan.pdf',
      operationId: 'downloadDietPlanPdf',
      request: { params: dto.idParam },
      responses: {
        200: { description: 'Diet plan PDF (every option of every meal)' },
        ...problemDocs(404),
      },
    }),
    async (c) => {
      const { id } = c.req.valid('param');
      const existing = await getPlanWithItems(db, id);
      if (!existing) throw notFound();
      await authorizeClient(c, 'plan.read', existing.plan.clientId);
      const result = await getDietPlanPdfData(db, id);
      if (!result.ok) {
        throw new ProblemError(404, 'NOT_FOUND', 'Plan not found');
      }
      const pdf = await renderDietPlanPdf(result.value);
      const filename = dietPlanFilename(result.value.clientName);
      return new Response(new Uint8Array(pdf), {
        status: 200,
        headers: {
          'content-type': 'application/pdf',
          'content-disposition': `attachment; filename="${filename}"`,
          'cache-control': 'no-store',
        },
      });
    },
  );

  app.openapi(
    createRoute({
      method: 'patch',
      path: '/v1/meal-plans/{id}',
      operationId: 'patchPlan',
      request: { params: dto.idParam, body: jsonBody(dto.patchPlanBody) },
      responses: {
        200: { description: 'Updated plan with items', ...json(dto.anyObject) },
        ...problemDocs(404),
        409: {
          description:
            'Problem details. PLAN_CHANGED: what the edit names is not in the plan as it was, or `shown` is not what the option holds. FOOD_RULES_CHANGED: the client food rules were saved while an option was being made. Nothing is saved.',
          ...json(dto.problem),
        },
        422: {
          description:
            "Problem details. ALLERGEN_CONFLICT when an added, swapped or copied food carries one of the client allergens (the whole batch is rolled back); FOOD_RULE_CONFLICT when it breaks one of the client's dietary rules, such as halal (the batch is rolled back too; detail names the rule and the food); OPTION_LIMIT (a fourth option), LAST_OPTION (removing a meal's only option), OPTION_NOT_FOUND, OPTION_GAP, ADD_OPTION_NOT_ALONE, SOLVER_FAILED or FIT_FAILED for option edits; PLAN_NOT_EDITABLE, ITEM_NOT_FOUND, FOOD_NOT_FOUND, MEAL_NOT_FOUND or DAY_NOT_FOUND for other refused edits; or an invalid body.",
          ...json(dto.problem),
        },
      },
    }),
    async (c) => {
      const planBefore = await getPlanWithItems(db, c.req.valid('param').id);
      if (!planBefore) throw notFound();
      await authorizeClient(c, 'plan.edit', planBefore.plan.clientId);
      const coach = asCoach(c.get('principal'));
      return idempotent(c, async (markSaved) => {
        const tenant = await resolveTenantManifest(c.get('principal'));
        const result = await patchPlan(
          db,
          coach,
          c.req.valid('param').id,
          c.req.valid('json').ops,
          { manifest: tenant, ai: resolveAiConfig(tenant) },
          markSaved,
        );
        if (!result.ok) {
          if (result.error.code === 'PLAN_NOT_FOUND') {
            throw new ProblemError(404, 'NOT_FOUND', 'Plan not found');
          }
          if (result.error.code === 'PLAN_CHANGED') throw planChanged();
          if (result.error.code === 'FOOD_RULES_CHANGED') throw foodRulesChanged();
          if (result.error.code === 'ALLERGEN_CONFLICT') {
            throw new ProblemError(
              422,
              'ALLERGEN_CONFLICT',
              'This food contains an allergen the client must avoid',
              `allergen=${result.error.allergen}`,
            );
          }
          if (result.error.code === 'FOOD_RULE_CONFLICT') {
            throw new ProblemError(
              422,
              'FOOD_RULE_CONFLICT',
              FOOD_RULE_TITLES[result.error.rule],
              `rule=${result.error.rule}, foodId=${result.error.foodId}`,
            );
          }
          if (result.error.code === 'FIT_FAILED') {
            const { error } = result.error;
            const food = error.code === 'DUPLICATE_FOOD' ? `, foodId=${error.foodId}` : '';
            throw new ProblemError(
              422,
              'FIT_FAILED',
              'Plan edit rejected',
              `reason=${error.code}${food}`,
            );
          }
          throw new ProblemError(
            422,
            result.error.code,
            'Plan edit rejected',
            JSON.stringify(result.error),
          );
        }
        // Explicit status: 422 now has its own typed entry, and errors are thrown as ProblemError.
        return c.json(result.value, 200);
      });
    },
  );

  app.openapi(
    createRoute({
      method: 'post',
      path: '/v1/meal-plans/{id}/days/{day}/meals/{mealIndex}/regenerate',
      operationId: 'regenerateMeal',
      request: {
        params: dto.regenerateMealParam,
        body: { ...json(dto.regenerateMealBody), required: true },
      },
      responses: {
        200: { description: 'Plan with the regenerated meal', ...json(dto.anyObject) },
        ...problemDocs(404, 422),
        409: {
          description:
            'Problem details. PLAN_CHANGED: the option changed while its meal was being made, or `shown` is not what it holds. FOOD_RULES_CHANGED: the client food rules were saved meanwhile. The option stays as it is.',
          ...json(dto.problem),
        },
      },
    }),
    async (c) => {
      const { id, day, mealIndex } = c.req.valid('param');
      const existing = await getPlanWithItems(db, id);
      if (!existing) throw notFound();
      await authorizeClient(c, 'plan.edit', existing.plan.clientId);
      const coach = asCoach(c.get('principal'));
      return idempotent(c, async (markSaved) => {
        const tenant = await resolveTenantManifest(c.get('principal'));
        const result = await regenerateMeal(
          db,
          coach,
          tenant,
          resolveAiConfig(tenant),
          id,
          day,
          mealIndex,
          c.req.valid('json').shown,
          markSaved,
        );
        if (!result.ok) {
          if (result.error.code === 'PLAN_NOT_FOUND') {
            throw new ProblemError(404, 'NOT_FOUND', 'Plan not found');
          }
          if (result.error.code === 'PLAN_CHANGED') throw planChanged();
          if (result.error.code === 'FOOD_RULES_CHANGED') throw foodRulesChanged();
          if (result.error.code === 'MEAL_NOT_FOUND') {
            throw new ProblemError(404, 'NOT_FOUND', 'Meal not found on this day');
          }
          throw new ProblemError(
            422,
            result.error.code,
            'Meal regeneration failed',
            JSON.stringify(result.error),
          );
        }
        return c.json(result.value, 200);
      });
    },
  );

  app.openapi(
    createRoute({
      method: 'post',
      path: '/v1/meal-plans/{id}/regenerate',
      operationId: 'replaceMeals',
      request: { params: dto.idParam, body: jsonBody(dto.replaceMealsBody) },
      responses: {
        200: { description: 'The same draft with new meals', ...json(dto.planWithItems) },
        ...problemDocs(403, 404, 429),
        409: {
          description:
            'Problem details. PLAN_CHANGED: the meals were edited or replaced since they were read, or `shown` is not what the draft holds. FOOD_RULES_CHANGED: the client food rules were saved while the new meals were being made. Nothing is replaced.',
          ...json(dto.problem),
        },
        422: {
          description:
            'Problem details. PLAN_NOT_EDITABLE: only a DRAFT; SOLVER_FAILED or ALLERGEN_POSTCHECK_FAILED: no new meals could be made, and the old ones stay; or an invalid body.',
          ...json(dto.problem),
        },
      },
    }),
    async (c) => {
      const { id } = c.req.valid('param');
      const existing = await getPlanWithItems(db, id);
      if (!existing) throw notFound();
      await Promise.all([
        authorizeClient(c, 'plan.generate', existing.plan.clientId),
        authorizeClient(c, 'plan.edit', existing.plan.clientId),
      ]);
      const coach = asCoach(c.get('principal'));
      return idempotent(c, async (markSaved) => {
        const { generationId, shown, override } = c.req.valid('json');
        const tenant = await resolveTenantManifest(c.get('principal'));
        const result = await replaceMeals(db, coach, tenant, id, {
          ai: resolveAiConfig(tenant),
          expectedGenerationId: generationId,
          markSaved,
          ...(shown === undefined ? {} : { shown }),
          ...(override === undefined ? {} : { override }),
        });
        if (!result.ok) {
          if (result.error.code === 'PLAN_NOT_FOUND') throw notFound();
          if (result.error.code === 'PLAN_CHANGED') throw planChanged();
          throw generateProblem(result.error);
        }
        return c.json(result.value, 200);
      });
    },
  );

  app.openapi(
    createRoute({
      method: 'post',
      path: '/v1/meal-plans/{id}/publish',
      operationId: 'publishPlan',
      request: { params: dto.idParam, body: jsonBody(dto.publishBody) },
      responses: {
        200: {
          description: "Published plan. The client's drafts with a lower version are closed.",
          ...json(dto.anyObject),
        },
        ...problemDocs(404),
        409: {
          description:
            'Problem details. PLAN_CHANGED: `shown` is not what the plan holds. It is not published.',
          ...json(dto.problem),
        },
        422: {
          description:
            "Problem details. ALLERGEN_CONFLICT when an item's food carries an allergen of the client's current dietary profile (detail names each item; acknowledgeDrift doesn't override it); FOOD_RULE_CONFLICT, in the same form, when a food breaks one of the client's dietary rules; DRIFT_ACK_REQUIRED when an option is out of range or a meal has none; PLAN_EMPTY, REVIEW_REQUIRED or PLAN_NOT_PUBLISHABLE for other refusals; or an invalid body.",
          ...json(dto.problem),
        },
      },
    }),
    async (c) => {
      const existing = await getPlanWithItems(db, c.req.valid('param').id);
      if (!existing) throw notFound();
      await authorizeClient(c, 'plan.publish', existing.plan.clientId);
      const coach = asCoach(c.get('principal'));
      return idempotent(c, async (markSaved) => {
        const body = c.req.valid('json');
        const tenant = await resolveTenantManifest(c.get('principal'));
        const result = await publishPlan(
          db,
          coach,
          c.req.valid('param').id,
          {
            reviewed: body.reviewed,
            markSaved,
            ...(body.acknowledgeDrift === true ? { acknowledgeDrift: true } : {}),
            ...(body.shown === undefined ? {} : { shown: body.shown }),
          },
          {
            kcalTolerancePct: tenant.aiConfig.kcalTolerancePct,
            macroTolerancePct: tenant.aiConfig.macroTolerancePct,
          },
        );
        if (!result.ok) {
          if (result.error.code === 'PLAN_NOT_FOUND') {
            throw new ProblemError(404, 'NOT_FOUND', 'Plan not found');
          }
          if (result.error.code === 'PLAN_CHANGED') throw planChanged();
          if (result.error.code === 'ALLERGEN_CONFLICT') {
            throw new ProblemError(
              422,
              'ALLERGEN_CONFLICT',
              "This plan has a food with an allergen in the client's dietary profile",
              result.error.conflicts
                .map((i) => `${i.foodName} (${i.allergen}, option ${i.day}, item ${i.itemId})`)
                .join('; '),
            );
          }
          if (result.error.code === 'FOOD_RULE_CONFLICT') {
            throw new ProblemError(
              422,
              'FOOD_RULE_CONFLICT',
              "This plan has a food that breaks the client's dietary rules",
              result.error.conflicts
                .map((i) => `${i.foodName} (${i.rule}, option ${i.day}, item ${i.itemId})`)
                .join('; '),
            );
          }
          if (result.error.code === 'DRIFT_ACK_REQUIRED') {
            throw new ProblemError(
              422,
              'DRIFT_ACK_REQUIRED',
              'Options are outside tolerance. Acknowledge drift to publish',
              `options=${result.error.options.map((o) => `${o.mealIndex}:${o.option}`).join(',')}`,
            );
          }
          if (result.error.code === 'PLAN_EMPTY') {
            throw new ProblemError(
              422,
              'PLAN_EMPTY',
              'Plan has no meals. Add food before publishing',
            );
          }
          if (result.error.code === 'REVIEW_REQUIRED') {
            throw new ProblemError(422, 'REVIEW_REQUIRED', 'Coach review confirmation required');
          }
          throw new ProblemError(422, result.error.code, 'Plan cannot be published');
        }
        // Explicit status: 422 has its own typed entry, as on PATCH.
        return c.json(result.value, 200);
      });
    },
  );

  app.openapi(
    createRoute({
      method: 'delete',
      path: '/v1/meal-plans/{id}',
      operationId: 'discardPlan',
      request: { params: dto.idParam },
      responses: {
        204: { description: 'Discarded: the draft is archived and leaves the version list' },
        ...problemDocs(403, 404),
        422: {
          description: 'Problem details. PLAN_NOT_DISCARDABLE: only a DRAFT can be discarded.',
          ...json(dto.problem),
        },
      },
    }),
    async (c) => {
      const { id } = c.req.valid('param');
      const existing = await getPlanWithItems(db, id);
      if (!existing) throw notFound();
      await authorizeClient(c, 'plan.edit', existing.plan.clientId);
      const result = await discardPlan(db, asCoach(c.get('principal')), id);
      if (!result.ok) {
        if (result.error.code === 'PLAN_NOT_FOUND') throw notFound();
        throw new ProblemError(
          422,
          'PLAN_NOT_DISCARDABLE',
          'Only a draft can be discarded',
          `status=${result.error.status}`,
        );
      }
      return c.body(null, 204);
    },
  );
};
