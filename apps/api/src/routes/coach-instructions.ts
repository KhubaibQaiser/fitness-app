import { createRoute } from '@hono/zod-openapi';
import {
  getActiveInstructions,
  saveInstructions,
  type InstructionsError,
} from '@gymos/modules/nutrition';
import { json, jsonBody, problemDocs, type GymosApp } from '../http';
import { ProblemError } from '../problems';
import { type RouteBind } from '../route-bind';
import * as dto from '../schemas';

const REFUSALS: Record<InstructionsError['code'], string> = {
  INSTRUCTIONS_REFUSED: 'The instructions have characters that cannot be saved.',
  INSTRUCTIONS_TOO_LONG: 'The instructions can be 2,000 characters at most.',
  INSTRUCTIONS_CONTACT_DETAILS:
    'Take out emails, phone numbers and links. This text is sent to the AI.',
};

/**
 * Coach-scoped Layer-3 narration override (ADR-0015 D2). Self-scoped by
 * construction — a coach can only ever read/write their own instructions,
 * keyed by their own `coachId` — so no separate `authorize()` RBAC check is
 * needed beyond `asCoach` confirming the principal has a coach profile at
 * all, matching the existing `/v1/me` route's self-scope pattern.
 */
export const registerCoachInstructionsRoutes = (app: GymosApp, bind: RouteBind): void => {
  const { db, asCoach } = bind;

  app.openapi(
    createRoute({
      method: 'get',
      path: '/v1/me/meal-instructions',
      operationId: 'getMealInstructions',
      responses: { 200: { description: 'Active coach meal instructions', ...json(dto.anyObject) } },
    }),
    async (c) => {
      const { coachId } = asCoach(c.get('principal'));
      const active = await getActiveInstructions(db, coachId);
      return c.json({ instructions: active });
    },
  );

  app.openapi(
    createRoute({
      method: 'put',
      path: '/v1/me/meal-instructions',
      operationId: 'putMealInstructions',
      request: { body: jsonBody(dto.putMealInstructionsBody) },
      responses: {
        200: { description: 'Saved coach meal instructions', ...json(dto.anyObject) },
        ...problemDocs(422),
      },
    }),
    async (c) => {
      const principal = asCoach(c.get('principal'));
      const { text } = c.req.valid('json');
      const result = await saveInstructions(db, principal, text);
      if (!result.ok) throw new ProblemError(422, result.error.code, REFUSALS[result.error.code]);
      return c.json({ instructions: result.value });
    },
  );
};
