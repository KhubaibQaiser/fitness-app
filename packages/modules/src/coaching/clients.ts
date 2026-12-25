import { and, desc, eq, ilike, sql } from 'drizzle-orm';
import {
  err,
  INTAKE_CONSENT_TEXT,
  ok,
  type ClientIntake,
  type Result,
  type SignedClientIntake,
} from '@gymos/core';
import { nowIso, schema as s, type Db, type DbOrTx, type MarkSaved } from '@gymos/db';
import { writeDietaryProfileTx, type RestrictionInput } from '../nutrition/dietary';
import { writeAudit } from '../shared/audit';
import { type TenantManifest } from '../tenancy';
import { type ClientScope } from './client-scope';
import { clientHasSignedIntake } from './credentials';
import { createGoalTx, type CreateGoalInput, type GoalError } from './goals';
import { discardIntakeDraft } from './intake-drafts';
import { readIntakeDetails } from './intake-form';
import { recordVitals, type RecordVitalsInput } from './vitals';

export type { ClientIntake, SignedClientIntake };

type UnsignedClientIntake = Pick<ClientIntake, 'heightDisplayUnit'>;

export type ClientListItem = {
  id: string;
  name: string;
  status: 'active' | 'archived';
  attentionScore: number;
  attentionReasons: { code: string; weight: number; since: string }[];
  latestWeightKg: number | null;
  goalPreset: string | null;
};

export type MedicalFlags = {
  pregnant?: boolean | undefined;
  conditions?: string[] | undefined;
  physicianClearanceRequired?: boolean | undefined;
};

export type ListClientsOpts = {
  q?: string;
  status?: 'active' | 'archived';
  limit?: number;
  scope: ClientScope;
};

export const listClients = async (db: Db, opts: ListClientsOpts): Promise<ClientListItem[]> => {
  const conditions = [
    opts.status ? eq(s.clients.status, opts.status) : eq(s.clients.status, 'active'),
    ...(opts.q ? [ilike(s.clients.name, `%${opts.q}%`)] : []),
    opts.scope.where,
  ];

  const rows = await db
    .select({
      id: s.clients.id,
      outletId: s.clients.outletId,
      orgId: s.outlets.orgId,
      userId: s.clients.userId,
      name: s.clients.name,
      status: s.clients.status,
      attentionScore: sql<number>`coalesce(${s.clientAttention.score}, 0)::int`,
      attentionReasons: s.clientAttention.reasons,
      latestWeightKg: sql<number | null>`(
        select v.weight_kg::float from vitals v
        where v.client_id = ${s.clients.id} and v.weight_kg is not null
          and ${s.vitalsNotReplaced(sql`v.id`)}
        order by v.recorded_at desc, v.created_at desc limit 1
      )`,
      goalPreset: sql<string | null>`(
        select g.preset::text from client_goals g
        where g.client_id = ${s.clients.id} and g.status = 'ACTIVE' limit 1
      )`,
    })
    .from(s.clients)
    .innerJoin(s.outlets, eq(s.outlets.id, s.clients.outletId))
    .leftJoin(s.clientAttention, eq(s.clientAttention.clientId, s.clients.id))
    .where(and(...conditions))
    .orderBy(desc(sql`coalesce(${s.clientAttention.score}, 0)`), s.clients.name)
    .limit(opts.limit ?? 200);
  return rows
    .filter((r) => opts.scope.includes(r))
    .map((r) => ({
      id: r.id,
      name: r.name,
      status: r.status,
      attentionScore: r.attentionScore,
      attentionReasons: r.attentionReasons ?? [],
      latestWeightKg: opts.scope.allows('vitals.read', r) ? r.latestWeightKg : null,
      goalPreset: opts.scope.allows('goal.read', r) ? r.goalPreset : null,
    }));
};

export type CreateClientInput = {
  name: string;
  sex: 'F' | 'M';
  dob?: string | undefined;
  phone?: string | undefined;
  email?: string | undefined;
  heightCm?: number | undefined;
  activityLevel?: number | undefined;
  medicalFlags?: MedicalFlags | undefined;
  intake?: UnsignedClientIntake | undefined;
};

export const createClient = async (
  db: Db,
  principal: { userId: string; coachId: string; outletId: string },
  input: CreateClientInput,
  markSaved?: MarkSaved,
) => {
  return db.transaction(async (tx) => {
    const [client] = await tx
      .insert(s.clients)
      .values({
        outletId: principal.outletId,
        name: input.name,
        sex: input.sex,
        dob: input.dob ?? null,
        phone: input.phone ?? null,
        email: input.email ?? null,
        heightCm: input.heightCm ?? null,
        activityLevel: input.activityLevel ?? null,
        medicalFlags: input.medicalFlags ?? null,
        intake: input.intake ?? null,
      })
      .returning();
    if (!client) throw new Error('client insert failed');
    await tx.insert(s.coachAssignments).values({
      coachId: principal.coachId,
      clientId: client.id,
      outletId: principal.outletId,
      assignedBy: principal.userId,
    });
    await tx.insert(s.clientAttention).values({
      clientId: client.id,
      score: 50,
      reasons: [{ code: 'NEW_CLIENT', weight: 50, since: nowIso() }],
      computedAt: nowIso(),
    });
    await writeAudit(tx, {
      actorUserId: principal.userId,
      actorRole: 'COACH',
      action: 'client.create',
      resourceType: 'client',
      resourceId: client.id,
      after: { name: client.name },
    });
    await markSaved?.(tx);
    return client;
  });
};

export type OnboardVitalsInput = Pick<
  RecordVitalsInput,
  | 'weightKg'
  | 'chestCm'
  | 'waistCm'
  | 'hipCm'
  | 'armCm'
  | 'armLeftCm'
  | 'armRightCm'
  | 'thighCm'
  | 'thighLeftCm'
  | 'thighRightCm'
  | 'bodyFatPct'
> & { weightKg: number };

export type OnboardClientInput = {
  client: CreateClientInput & {
    heightCm: number;
    activityLevel: number;
    intake: SignedClientIntake;
  };
  vitals: OnboardVitalsInput;
  goal: CreateGoalInput;
  dietary?: RestrictionInput[];
  /** The coach's live intake draft this finishes: deleted with the create, and its id becomes the client's. */
  draftId?: string;
};

export type OnboardClientResult = {
  client: typeof s.clients.$inferSelect;
  vitals: typeof s.vitals.$inferSelect;
  goal: typeof s.clientGoals.$inferSelect;
};

export type OnboardError = GoalError | { code: 'DRAFT_GONE' };

const signIntake = async (
  tx: DbOrTx,
  clientId: string,
  previous: ClientIntake | null,
  signed: SignedClientIntake,
) => {
  const [client] = await tx
    .update(s.clients)
    .set({
      intake: {
        ...previous,
        signaturePngBase64: signed.signaturePngBase64,
        signedAt: signed.signedAt,
        ...(signed.heightDisplayUnit !== undefined
          ? { heightDisplayUnit: signed.heightDisplayUnit }
          : {}),
        consentText: INTAKE_CONSENT_TEXT,
        details: await readIntakeDetails(tx, clientId),
      },
    })
    .where(eq(s.clients.id, clientId))
    .returning();
  if (!client) throw new Error('client sign failed');
  return client;
};

class OnboardAbortError extends Error {
  constructor(readonly result: Result<never, OnboardError>) {
    super('onboard_aborted');
    this.name = 'OnboardAbortError';
  }
}

/** Atomic onboarding: client + assignment + initial vitals + goal. */
export const onboardClient = async (
  db: Db,
  principal: { userId: string; coachId: string; orgId: string; outletId: string },
  input: OnboardClientInput,
  manifest?: TenantManifest,
  markSaved?: MarkSaved,
): Promise<Result<OnboardClientResult, OnboardError>> => {
  try {
    return await db.transaction(async (tx) => {
      if (
        input.draftId !== undefined &&
        !(await discardIntakeDraft(tx, principal, input.draftId))
      ) {
        throw new OnboardAbortError(err({ code: 'DRAFT_GONE' }));
      }

      const [client] = await tx
        .insert(s.clients)
        .values({
          ...(input.draftId !== undefined ? { id: input.draftId } : {}),
          outletId: principal.outletId,
          name: input.client.name,
          sex: input.client.sex,
          dob: input.client.dob ?? null,
          phone: input.client.phone ?? null,
          email: input.client.email ?? null,
          heightCm: input.client.heightCm,
          activityLevel: input.client.activityLevel,
          medicalFlags: input.client.medicalFlags ?? null,
        })
        .returning();
      if (!client) throw new Error('client insert failed');

      await tx.insert(s.coachAssignments).values({
        coachId: principal.coachId,
        clientId: client.id,
        outletId: principal.outletId,
        assignedBy: principal.userId,
      });
      await tx.insert(s.clientAttention).values({
        clientId: client.id,
        score: 50,
        reasons: [{ code: 'NEW_CLIENT', weight: 50, since: nowIso() }],
        computedAt: nowIso(),
      });
      await writeAudit(tx, {
        actorUserId: principal.userId,
        actorRole: 'COACH',
        action: 'client.onboard',
        resourceType: 'client',
        resourceId: client.id,
        after: { name: client.name },
      });

      const vitals = await recordVitals(tx, principal, client.id, {
        weightKg: input.vitals.weightKg,
        ...(input.vitals.chestCm !== undefined ? { chestCm: input.vitals.chestCm } : {}),
        ...(input.vitals.waistCm !== undefined ? { waistCm: input.vitals.waistCm } : {}),
        ...(input.vitals.hipCm !== undefined ? { hipCm: input.vitals.hipCm } : {}),
        ...(input.vitals.armCm !== undefined ? { armCm: input.vitals.armCm } : {}),
        ...(input.vitals.armLeftCm !== undefined ? { armLeftCm: input.vitals.armLeftCm } : {}),
        ...(input.vitals.armRightCm !== undefined ? { armRightCm: input.vitals.armRightCm } : {}),
        ...(input.vitals.thighCm !== undefined ? { thighCm: input.vitals.thighCm } : {}),
        ...(input.vitals.thighLeftCm !== undefined
          ? { thighLeftCm: input.vitals.thighLeftCm }
          : {}),
        ...(input.vitals.thighRightCm !== undefined
          ? { thighRightCm: input.vitals.thighRightCm }
          : {}),
        ...(input.vitals.bodyFatPct !== undefined ? { bodyFatPct: input.vitals.bodyFatPct } : {}),
      });

      const goalResult = await createGoalTx(tx, principal, client, input.goal, manifest);
      if (!goalResult.ok) {
        throw new OnboardAbortError(goalResult);
      }

      await writeDietaryProfileTx(tx, principal, client.id, input.dietary ?? []);

      const signed = await signIntake(tx, client.id, null, input.client.intake);
      await markSaved?.(tx);
      return ok({ client: signed, vitals, goal: goalResult.value });
    });
  } catch (caught) {
    if (caught instanceof OnboardAbortError) {
      return caught.result;
    }
    throw caught;
  }
};

export const getClient = async (db: Db, clientId: string) => {
  const [client] = await db.select().from(s.clients).where(eq(s.clients.id, clientId)).limit(1);
  return client ?? null;
};

/** The stored client's organization (through its outlet), for authorization; null when absent. */
export const getClientOrgId = async (db: Db, clientId: string): Promise<string | null> => {
  const [row] = await db
    .select({ orgId: s.outlets.orgId })
    .from(s.clients)
    .innerJoin(s.outlets, eq(s.outlets.id, s.clients.outletId))
    .where(eq(s.clients.id, clientId))
    .limit(1);
  return row?.orgId ?? null;
};

export type UpdateClientInput = {
  name?: string | undefined;
  sex?: 'F' | 'M' | undefined;
  dob?: string | undefined;
  phone?: string | undefined;
  email?: string | undefined;
  heightCm?: number | undefined;
  activityLevel?: number | undefined;
  medicalFlags?: MedicalFlags | undefined;
  intake?: UnsignedClientIntake | undefined;
  status?: 'active' | 'archived' | undefined;
};

export type UpdateClientError = { code: 'CLIENT_NOT_FOUND' } | { code: 'ALREADY_SIGNED' };

export const updateClient = async (
  db: Db,
  principal: { userId: string },
  clientId: string,
  input: UpdateClientInput,
): Promise<Result<typeof s.clients.$inferSelect, UpdateClientError>> =>
  db.transaction(async (tx) => {
    const [current] = await tx
      .select({ intake: s.clients.intake })
      .from(s.clients)
      .where(eq(s.clients.id, clientId))
      .for('update');
    if (!current) return err({ code: 'CLIENT_NOT_FOUND' });
    if (input.intake !== undefined && clientHasSignedIntake(current.intake)) {
      return err({ code: 'ALREADY_SIGNED' });
    }
    const [updated] = await tx
      .update(s.clients)
      .set({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.sex !== undefined ? { sex: input.sex } : {}),
        ...(input.dob !== undefined ? { dob: input.dob } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.email !== undefined ? { email: input.email } : {}),
        ...(input.heightCm !== undefined ? { heightCm: input.heightCm } : {}),
        ...(input.activityLevel !== undefined ? { activityLevel: input.activityLevel } : {}),
        ...(input.medicalFlags !== undefined ? { medicalFlags: input.medicalFlags } : {}),
        ...(input.intake !== undefined ? { intake: input.intake } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
      })
      .where(eq(s.clients.id, clientId))
      .returning();
    if (!updated) throw new Error('client update failed');
    await writeAudit(tx, {
      actorUserId: principal.userId,
      actorRole: 'COACH',
      action: 'client.update',
      resourceType: 'client',
      resourceId: clientId,
      after: input,
    });
    return ok(updated);
  });

export type CollectSignatureError = { code: 'CLIENT_NOT_FOUND' } | { code: 'ALREADY_SIGNED' };

/**
 * Signs an existing client's unsigned intake as onboarding would (F7.7), keeping its other fields.
 * A signed intake is never replaced.
 */
export const collectClientSignature = async (
  db: Db,
  principal: { userId: string },
  clientId: string,
  signed: SignedClientIntake,
): Promise<Result<{ clientId: string; signedAt: string }, CollectSignatureError>> =>
  db.transaction(async (tx) => {
    const [client] = await tx
      .select({ intake: s.clients.intake })
      .from(s.clients)
      .where(eq(s.clients.id, clientId))
      .for('update');
    if (!client) return err({ code: 'CLIENT_NOT_FOUND' });
    if (clientHasSignedIntake(client.intake)) return err({ code: 'ALREADY_SIGNED' });
    await signIntake(tx, clientId, client.intake, signed);
    await writeAudit(tx, {
      actorUserId: principal.userId,
      actorRole: 'COACH',
      action: 'client.sign',
      resourceType: 'client',
      resourceId: clientId,
      after: { signedAt: signed.signedAt },
    });
    return ok({ clientId, signedAt: signed.signedAt });
  });
