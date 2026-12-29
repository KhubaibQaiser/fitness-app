import { createRoute, z } from '@hono/zod-openapi';
import { MATRIX } from '@gymos/core/rbac';
import { errorForLog } from '@gymos/db';
import {
  cleanNoteHtml,
  clientRosterStatus,
  collectClientSignature,
  createClient,
  createNote,
  getActiveGoal,
  getClient,
  getIntakeForm,
  goalProgressPct,
  latestWeightKg,
  listCheckIns,
  listClients,
  listNotes,
  listRoster,
  onboardClient,
  resolveClientScope,
  todayAtOutlet,
  todayForClient,
  updateClient,
} from '@gymos/modules/coaching';
import { resolvePrincipal } from '@gymos/modules/identity';
import { getActiveProfile, listPlans } from '@gymos/modules/nutrition';
import { credentialsFilename, renderCredentialsPdf } from '../credentials-pdf';
import { requireDatesInRange } from '../date-limits';
import { json, jsonBody, problemDocs, type AppContext, type GymosApp } from '../http';
import { ProblemError, targetWeightTooLow } from '../problems';
import { allClientsScope, authorizeCreateClient, authorizeList, notFound } from '../rbac-http';
import { type RouteBind } from '../route-bind';
import * as dto from '../schemas';
import { UnreadableSignatureError } from '../signature';

const createdClient = z.object({ id: z.uuid() });
const onboardedClient = z.object({ client: createdClient });

const alreadySigned = () =>
  new ProblemError(409, 'ALREADY_SIGNED', "This client's intake is already signed");

export const registerClientRoutes = (app: GymosApp, bind: RouteBind): void => {
  const { db, authorizeClient, asCoach, resolveTenantManifest, idempotent } = bind;

  const authorizeNewClient = async (c: AppContext, clientId: string) => {
    const { userId, orgId } = c.get('principal');
    c.set('principal', await resolvePrincipal(db, userId, orgId));
    await authorizeClient(c, 'client.read', clientId);
  };

  app.openapi(
    createRoute({
      method: 'get',
      path: '/v1/clients',
      operationId: 'listClients',
      request: {
        query: z.object({
          q: z.string().optional(),
          status: z.enum(['active', 'archived']).optional(),
        }),
      },
      responses: { 200: { description: 'Roster, attention-sorted', ...json(dto.objectList) } },
    }),
    async (c) => {
      authorizeList(c, 'client.list');
      const { q, status } = c.req.valid('query');
      const items = await listClients(db, {
        ...(q !== undefined ? { q } : {}),
        ...(status !== undefined ? { status } : {}),
        scope: allClientsScope(c.get('principal')),
      });
      return c.json({ items });
    },
  );

  app.openapi(
    createRoute({
      method: 'get',
      path: '/v1/roster',
      operationId: 'listRoster',
      request: { query: dto.rosterQuery },
      responses: {
        200: { description: 'Active clients, 50 per page (keyset)', ...json(dto.rosterPage) },
        ...problemDocs(403, 404, 422),
      },
    }),
    async (c) => {
      const principal = c.get('principal');
      // authorize() needs a client id for COACH's 'assigned' grant; listRoster checks each row with can().
      if (!principal.actor.roles.some((role) => MATRIX[role]['client.list'] !== undefined)) {
        throw new ProblemError(404, 'NOT_FOUND', 'Resource not found');
      }
      const { scope: requested, ...query } = c.req.valid('query');
      const scope = resolveClientScope(principal, requested);
      if (!scope.ok) {
        throw new ProblemError(403, 'COACH_REQUIRED', 'My clients needs a coach account');
      }
      const page = await listRoster(db, { scope: scope.value, query });
      if (!page.ok) {
        throw new ProblemError(
          422,
          'INVALID_CURSOR',
          'This page link has expired. Reload the list.',
        );
      }
      return c.json({ scope: scope.value.choice, ...page.value }, 200);
    },
  );

  app.openapi(
    createRoute({
      method: 'post',
      path: '/v1/clients',
      operationId: 'createClient',
      request: { body: jsonBody(dto.createClientBody) },
      responses: {
        200: { description: 'Created client', ...json(dto.anyObject) },
        ...problemDocs(422),
      },
    }),
    async (c) => {
      authorizeCreateClient(c);
      const coach = asCoach(c.get('principal'));
      const saved = await idempotent(
        c,
        async (markSaved) => {
          const body = c.req.valid('json');
          await requireDatesInRange({ dob: { path: ['dob'], value: body.dob } }, () =>
            todayAtOutlet(db, coach.outletId),
          );
          const client = await createClient(db, coach, body, markSaved);
          return client;
        },
        { checkReplay: (body) => authorizeNewClient(c, createdClient.parse(body).id) },
      );
      return c.json(saved, 200);
    },
  );

  app.openapi(
    createRoute({
      method: 'post',
      path: '/v1/clients/onboard',
      operationId: 'onboardClient',
      request: { body: jsonBody(dto.onboardClientBody) },
      responses: {
        200: { description: 'Onboarded client with vitals and goal', ...json(dto.anyObject) },
        ...problemDocs(409, 422),
      },
    }),
    async (c) => {
      authorizeCreateClient(c);
      const coach = asCoach(c.get('principal'));
      const saved = await idempotent(
        c,
        async (markSaved) => {
          const body = c.req.valid('json');
          await requireDatesInRange(
            {
              dob: { path: ['client', 'dob'], value: body.client.dob },
              targetDate: { path: ['goal', 'targetDate'], value: body.goal.targetDate },
            },
            () => todayAtOutlet(db, coach.outletId),
          );
          const tenant = await resolveTenantManifest(c.get('principal'));
          const result = await onboardClient(
            db,
            coach,
            {
              client: {
                name: body.client.name,
                sex: body.client.sex,
                ...(body.client.dob !== undefined ? { dob: body.client.dob } : {}),
                ...(body.client.phone !== undefined ? { phone: body.client.phone } : {}),
                ...(body.client.email !== undefined ? { email: body.client.email } : {}),
                heightCm: body.client.heightCm,
                activityLevel: body.client.activityLevel,
                ...(body.client.medicalFlags !== undefined
                  ? { medicalFlags: body.client.medicalFlags }
                  : {}),
                intake: {
                  signaturePngBase64: body.client.intake.signaturePngBase64,
                  signedAt: body.client.intake.signedAt,
                  ...(body.client.intake.heightDisplayUnit !== undefined
                    ? { heightDisplayUnit: body.client.intake.heightDisplayUnit }
                    : {}),
                },
              },
              vitals: body.vitals,
              goal: body.goal,
              ...(body.dietary !== undefined ? { dietary: body.dietary } : {}),
              ...(body.draftId !== undefined ? { draftId: body.draftId } : {}),
            },
            tenant,
            markSaved,
          );
          if (!result.ok) {
            if (result.error.code === 'DRAFT_GONE') {
              throw new ProblemError(409, 'DRAFT_GONE', 'This draft is no longer available');
            }
            if (result.error.code === 'TARGET_WEIGHT_TOO_LOW')
              throw targetWeightTooLow(['goal', 'targetWeightKg']);
            throw new ProblemError(
              422,
              result.error.code,
              'Onboarding could not complete',
              JSON.stringify(result.error),
            );
          }
          return result.value;
        },
        { checkReplay: (body) => authorizeNewClient(c, onboardedClient.parse(body).client.id) },
      );
      return c.json(saved, 200);
    },
  );

  app.openapi(
    createRoute({
      method: 'get',
      path: '/v1/clients/{clientId}/credentials.pdf',
      operationId: 'downloadCredentialsPdf',
      request: { params: dto.clientIdParam },
      responses: {
        200: { description: 'Credentials PDF' },
        ...problemDocs(404, 422),
      },
    }),
    async (c) => {
      const { clientId } = c.req.valid('param');
      await authorizeClient(c, 'client.read', clientId);
      const result = await getIntakeForm(db, clientId);
      if (!result.ok) {
        if (result.error.code === 'CLIENT_NOT_FOUND') {
          throw new ProblemError(404, 'NOT_FOUND', 'Client not found');
        }
        throw new ProblemError(
          422,
          'SIGNATURE_MISSING',
          'Client has not completed e-sign onboarding',
        );
      }
      const pdf = await renderCredentialsPdf(result.value).catch((error: unknown) => {
        if (!(error instanceof UnreadableSignatureError)) throw error;
        console.error(
          `[${c.get('requestId')}] Credentials PDF: the stored signature can't be read`,
          errorForLog(error),
        );
        throw new ProblemError(422, 'SIGNATURE_UNREADABLE', "The saved signature can't be read");
      });
      const filename = credentialsFilename(result.value.details.name);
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
      method: 'get',
      path: '/v1/clients/{clientId}',
      operationId: 'getClientDetail',
      request: { params: dto.clientIdParam },
      responses: {
        200: { description: 'Aggregated client detail', ...json(dto.anyObject) },
        ...problemDocs(404),
      },
    }),
    async (c) => {
      const { clientId } = c.req.valid('param');
      await authorizeClient(c, 'client.read', clientId);
      const client = await getClient(db, clientId);
      if (!client) throw new ProblemError(404, 'NOT_FOUND', 'Client not found');
      const [goal, weight, profile, plans, checkIns, status] = await Promise.all([
        getActiveGoal(db, clientId),
        latestWeightKg(db, clientId),
        getActiveProfile(db, clientId),
        listPlans(db, clientId),
        listCheckIns(db, clientId, 8),
        clientRosterStatus(db, clientId),
      ]);
      return c.json({
        client,
        goal,
        latestWeightKg: weight,
        goalProgressPct: goal
          ? goalProgressPct(goal.startWeightKg, goal.targetWeightKg, weight)
          : null,
        status,
        dietaryProfile: profile,
        plans: plans.map((plan) => ({
          id: plan.id,
          version: plan.version,
          title: plan.title,
          status: plan.status,
          targets: plan.targets,
          publishedAt: plan.publishedAt,
        })),
        recentCheckIns: checkIns,
      });
    },
  );

  app.openapi(
    createRoute({
      method: 'patch',
      path: '/v1/clients/{clientId}',
      operationId: 'updateClient',
      request: { params: dto.clientIdParam, body: jsonBody(dto.updateClientBody) },
      responses: {
        200: { description: 'Updated client', ...json(dto.anyObject) },
        ...problemDocs(404, 409, 422),
      },
    }),
    async (c) => {
      const { clientId } = c.req.valid('param');
      await authorizeClient(c, 'client.manage', clientId);
      const body = c.req.valid('json');
      await requireDatesInRange({ dob: { path: ['dob'], value: body.dob } }, () =>
        todayForClient(db, clientId),
      );
      const updated = await updateClient(db, asCoach(c.get('principal')), clientId, body);
      if (!updated.ok) {
        if (updated.error.code === 'CLIENT_NOT_FOUND') {
          throw new ProblemError(404, 'NOT_FOUND', 'Client not found');
        }
        throw alreadySigned();
      }
      return c.json(updated.value, 200);
    },
  );

  app.openapi(
    createRoute({
      method: 'post',
      path: '/v1/clients/{clientId}/signature',
      operationId: 'collectClientSignature',
      request: { params: dto.clientIdParam, body: jsonBody(dto.signedClientIntakeSchema) },
      responses: {
        200: {
          description: 'The intake signed, as onboarding stores it',
          ...json(dto.clientSignature),
        },
        ...problemDocs(403, 404, 409, 422),
      },
    }),
    async (c) => {
      const { clientId } = c.req.valid('param');
      await authorizeClient(c, 'client.manage', clientId);
      const result = await collectClientSignature(
        db,
        asCoach(c.get('principal')),
        clientId,
        c.req.valid('json'),
      );
      if (!result.ok) {
        if (result.error.code === 'CLIENT_NOT_FOUND') throw notFound();
        throw alreadySigned();
      }
      return c.json(result.value, 200);
    },
  );

  // ---- notes ---------------------------------------------------------------------
  app.openapi(
    createRoute({
      method: 'get',
      path: '/v1/clients/{clientId}/notes',
      operationId: 'listNotes',
      request: { params: dto.clientIdParam },
      responses: {
        200: {
          description:
            'Notes, newest first. A note’s createdAt is when it was written, if that was sent, else when it was stored.',
          ...json(dto.objectList),
        },
      },
    }),
    async (c) => {
      const { clientId } = c.req.valid('param');
      await authorizeClient(c, 'notes.read', clientId);
      return c.json({ items: await listNotes(db, clientId) });
    },
  );

  app.openapi(
    createRoute({
      method: 'post',
      path: '/v1/clients/{clientId}/notes',
      operationId: 'createNote',
      request: { params: dto.clientIdParam, body: jsonBody(dto.noteBody) },
      responses: {
        200: {
          description: 'Created note; its createdAt is as in the list of notes.',
          ...json(dto.anyObject),
        },
        ...problemDocs(422),
      },
    }),
    async (c) => {
      const { clientId } = c.req.valid('param');
      await authorizeClient(c, 'notes.write', clientId);
      const coach = asCoach(c.get('principal'));
      const saved = await idempotent(c, async (markSaved) => {
        // Stored as HTML cleaned to an allow-list (`cleanNoteHtml`); the message names no rule.
        const { body: sent, writtenAt } = c.req.valid('json');
        const body = cleanNoteHtml(sent);
        if (body === null)
          throw new ProblemError(
            422,
            'NOTE_REFUSED',
            'The note has formatting or a link that cannot be saved.',
          );
        return createNote(db, coach, clientId, body, markSaved, writtenAt);
      });
      return c.json(saved, 200);
    },
  );
};
