import { isDeepStrictEqual } from 'node:util';
import { and, desc, eq, exists } from 'drizzle-orm';
import { err, ok, type Result } from '@gymos/core';
import { nowIso, schema as s, type Db, type DbOrTx, type MarkSaved } from '@gymos/db';
import { writeAudit } from '../shared/audit';
import { type TenantManifest } from '../tenancy';
import { getActiveProfile } from './dietary';
import { writeDraft } from './plan-draft';
import { lockPlan } from './plan-ops';
import { copyOfItem, resizeOptions, type OptionRef } from './plan-resize';
import { activeGoal, targetsAfterLivePlan, type TargetsError } from './plan-targets';
import { getPlanWithItems } from './plans';
import { safetyGateReasons } from './safety-gate';

export type StartNewDraftError =
  | TargetsError
  | { code: 'PLAN_NOT_FOUND' }
  | { code: 'PLAN_NOT_LIVE'; status: string }
  | { code: 'PLAN_CHANGED' }
  | { code: 'DRAFT_EXISTS'; planId: string }
  | { code: 'MEAL_COUNT_UNKNOWN' }
  | { code: 'BLOCKED_REQUIRES_OVERRIDE'; reasons: string[] }
  | { code: 'NO_ACTIVE_GOAL' }
  | { code: 'FOOD_RULES_CHANGED' };

export type NewDraft = NonNullable<Awaited<ReturnType<typeof getPlanWithItems>>> & {
  notResized: OptionRef[];
};

const refuseOpenDraft = async (
  db: DbOrTx,
  clientId: string,
): Promise<Result<null, Extract<StartNewDraftError, { code: 'DRAFT_EXISTS' }>>> => {
  const [draft] = await db
    .select({ id: s.mealPlans.id })
    .from(s.mealPlans)
    .where(
      and(
        eq(s.mealPlans.clientId, clientId),
        eq(s.mealPlans.status, 'DRAFT'),
        exists(
          db
            .select({ id: s.mealPlanItems.id })
            .from(s.mealPlanItems)
            .where(eq(s.mealPlanItems.planId, s.mealPlans.id)),
        ),
      ),
    )
    .orderBy(desc(s.mealPlans.version))
    .limit(1);
  return draft ? err({ code: 'DRAFT_EXISTS', planId: draft.id }) : ok(null);
};

export const startNewDraft = async (
  db: Db,
  principal: { userId: string; coachId: string; outletId: string },
  manifest: TenantManifest,
  planId: string,
  { override, markSaved }: { override?: { reason: string }; markSaved?: MarkSaved | undefined },
): Promise<Result<NewDraft, StartNewDraftError>> => {
  const live = await getPlanWithItems(db, planId);
  if (!live) return err({ code: 'PLAN_NOT_FOUND' });
  const { clientId, mealCount, title, status } = live.plan;
  if (status !== 'PUBLISHED') return err({ code: 'PLAN_NOT_LIVE', status });
  const noDraft = await refuseOpenDraft(db, clientId);
  if (!noDraft.ok) return noDraft;
  if (mealCount === null) return err({ code: 'MEAL_COUNT_UNKNOWN' });

  const [[client], profile, goal] = await Promise.all([
    db.select().from(s.clients).where(eq(s.clients.id, clientId)),
    getActiveProfile(db, clientId),
    activeGoal(db, clientId),
  ]);
  if (!client) throw new Error(`startNewDraft: plan ${planId} has no client`);
  const { kcalTolerancePct, macroTolerancePct } = manifest.aiConfig;
  const generation = {
    clientId,
    outletId: client.outletId,
    coachId: principal.coachId,
    kind: 'ADJUSTMENT' as const,
    config: { mealCount, kcalTolerancePct, macroTolerancePct, copiedFromPlanId: planId },
  };
  const refuseWithoutReason = async (
    on: DbOrTx,
    person: typeof client,
    restrictions: readonly { type: string }[],
  ): Promise<Result<null, Extract<StartNewDraftError, { code: 'BLOCKED_REQUIRES_OVERRIDE' }>>> => {
    const reasons = safetyGateReasons(person, restrictions);
    if (reasons.length === 0 || override !== undefined) return ok(null);
    await on.insert(s.planGenerations).values({
      ...generation,
      status: 'BLOCKED_REQUIRES_OVERRIDE',
      inputs: { gateReasons: reasons },
    });
    return err({ code: 'BLOCKED_REQUIRES_OVERRIDE', reasons });
  };
  const gate = await refuseWithoutReason(db, client, profile?.restrictions ?? []);
  if (!gate.ok) return gate;
  if (!goal) return err({ code: 'NO_ACTIVE_GOAL' });
  const chosen = await targetsAfterLivePlan(db, manifest, client, goal, live.plan);
  if (!chosen.ok) return chosen;
  const { targets, targetsGenerationId } = chosen.value;
  const { items, notResized } = await resizeOptions(
    db,
    live.items.map(copyOfItem),
    mealCount,
    targets,
    manifest.aiConfig,
  );

  return db.transaction(async (tx): Promise<Result<NewDraft, StartNewDraftError>> => {
    await lockPlan(tx, planId);
    const now = await getPlanWithItems(tx, planId);
    if (!now) return err({ code: 'PLAN_NOT_FOUND' });
    if (now.plan.status !== 'PUBLISHED') {
      return err({ code: 'PLAN_NOT_LIVE', status: now.plan.status });
    }
    if (!isDeepStrictEqual(now, live)) return err({ code: 'PLAN_CHANGED' });
    const stillNoDraft = await refuseOpenDraft(tx, clientId);
    if (!stillNoDraft.ok) return stillNoDraft;
    const [clientNow] = await tx.select().from(s.clients).where(eq(s.clients.id, clientId));
    if (!clientNow) throw new Error(`startNewDraft: client ${clientId} is gone`);
    const profileNow = await getActiveProfile(tx, clientId);
    const gateNow = await refuseWithoutReason(tx, clientNow, profileNow?.restrictions ?? []);
    if (!gateNow.ok) return gateNow;
    if (profileNow?.id !== profile?.id) return err({ code: 'FOOD_RULES_CHANGED' });

    const [made] = await tx
      .insert(s.planGenerations)
      .values({
        ...generation,
        status: 'SUCCEEDED',
        inputs: {
          sex: client.sex,
          preset: goal.preset,
          rate: goal.rate,
          expectedWeeklyDeltaKg: goal.expectedWeeklyDeltaKg,
          targets,
          ...(targetsGenerationId === null ? {} : { targetsGenerationId }),
        },
        ...(override
          ? { override: { byUserId: principal.userId, reason: override.reason, at: nowIso() } }
          : {}),
      })
      .returning({ id: s.planGenerations.id });
    if (!made) throw new Error('generation insert failed');
    const { plan, replaced } = await writeDraft(
      tx,
      principal,
      clientId,
      { targets, generationId: made.id, mealCount },
      (current) => current ?? title,
    );
    await tx
      .update(s.planGenerations)
      .set({ planId: plan.id })
      .where(eq(s.planGenerations.id, made.id));
    if (items.length > 0) {
      await tx.insert(s.mealPlanItems).values(items.map((item) => ({ ...item, planId: plan.id })));
    }
    await writeAudit(tx, {
      actorUserId: principal.userId,
      actorRole: 'COACH',
      action: 'plan.start_draft',
      resourceType: 'meal_plan',
      resourceId: plan.id,
      ...(replaced
        ? {
            before: {
              title: replaced.title,
              targets: replaced.targets,
              generationId: replaced.generationId,
            },
          }
        : {}),
      after: {
        version: plan.version,
        title: plan.title,
        targets,
        generationId: made.id,
        copiedFromPlanId: planId,
      },
    });
    const draft = await getPlanWithItems(tx, plan.id);
    if (!draft) throw new Error(`startNewDraft: plan ${plan.id} missing after write`);
    await markSaved?.(tx);
    return ok({ ...draft, notResized });
  });
};
