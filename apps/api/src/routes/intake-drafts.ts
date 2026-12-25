import { createRoute } from '@hono/zod-openapi';
import {
  createIntakeDraft,
  discardIntakeDraft,
  getIntakeDraft,
  listIntakeDrafts,
  updateIntakeDraft,
  type IntakeDraftError,
} from '@gymos/modules/coaching';
import { json, jsonBody, problemDocs, type AppContext, type GymosApp } from '../http';
import { ProblemError } from '../problems';
import { authorizeCreateClient, notFound } from '../rbac-http';
import { type RouteBind } from '../route-bind';
import * as dto from '../schemas';

const fail = (error: IntakeDraftError): never => {
  switch (error.code) {
    case 'DRAFT_TOO_LARGE':
      throw new ProblemError(
        422,
        'DRAFT_TOO_LARGE',
        'This draft is too large to save. Shorten the longest answers and try again.',
      );
    case 'NOT_FOUND':
      throw notFound();
  }
};

/**
 * A coach's unfinished intakes (F7.9, rulings O7). Every query filters by the signed-in coach
 * itself, so another coach's draft answers 404 exactly as a missing or expired one does.
 */
export const registerIntakeDraftRoutes = (app: GymosApp, bind: RouteBind): void => {
  const { db, asCoach, idempotent } = bind;
  /** Onboarding's gate: client.create, then a coach profile (403 COACH_REQUIRED without one). */
  const coach = (c: AppContext) => {
    authorizeCreateClient(c);
    return asCoach(c.get('principal'));
  };

  app.openapi(
    createRoute({
      method: 'get',
      path: '/v1/intake-drafts',
      operationId: 'listIntakeDrafts',
      responses: {
        200: { description: "The coach's drafts", ...json(dto.intakeDraftList) },
        ...problemDocs(403, 404),
      },
    }),
    async (c) => c.json({ items: await listIntakeDrafts(db, coach(c)) }, 200),
  );

  app.openapi(
    createRoute({
      method: 'post',
      path: '/v1/intake-drafts',
      operationId: 'createIntakeDraft',
      request: { body: jsonBody(dto.intakeDraftBody) },
      responses: {
        201: { description: 'The saved draft', ...json(dto.intakeDraftResponse) },
        ...problemDocs(403, 404, 422),
      },
    }),
    async (c) => {
      const owner = coach(c);
      const saved = await idempotent(
        c,
        async (markSaved) => {
          const result = await createIntakeDraft(db, owner, c.req.valid('json'), markSaved);
          return result.ok ? result.value : fail(result.error);
        },
        { status: 201 },
      );
      return c.json(saved, 201);
    },
  );

  app.openapi(
    createRoute({
      method: 'get',
      path: '/v1/intake-drafts/{draftId}',
      operationId: 'getIntakeDraft',
      request: { params: dto.draftIdParam },
      responses: {
        200: { description: 'One draft, with its fields', ...json(dto.intakeDraftResponse) },
        ...problemDocs(403, 404, 422),
      },
    }),
    async (c) => {
      const draft = await getIntakeDraft(db, coach(c), c.req.valid('param').draftId);
      if (draft === null) throw notFound();
      return c.json(draft, 200);
    },
  );

  app.openapi(
    createRoute({
      method: 'put',
      path: '/v1/intake-drafts/{draftId}',
      operationId: 'updateIntakeDraft',
      request: { params: dto.draftIdParam, body: jsonBody(dto.intakeDraftBody) },
      responses: {
        200: {
          description: 'The autosave: step and fields replaced, last write wins',
          ...json(dto.intakeDraftResponse),
        },
        ...problemDocs(403, 404, 422),
      },
    }),
    async (c) => {
      const result = await updateIntakeDraft(
        db,
        coach(c),
        c.req.valid('param').draftId,
        c.req.valid('json'),
      );
      return result.ok ? c.json(result.value, 200) : fail(result.error);
    },
  );

  app.openapi(
    createRoute({
      method: 'delete',
      path: '/v1/intake-drafts/{draftId}',
      operationId: 'discardIntakeDraft',
      request: { params: dto.draftIdParam },
      responses: {
        204: { description: 'Discarded' },
        ...problemDocs(403, 404, 422),
      },
    }),
    async (c) => {
      if (!(await discardIntakeDraft(db, coach(c), c.req.valid('param').draftId))) {
        throw notFound();
      }
      return c.body(null, 204);
    },
  );
};
