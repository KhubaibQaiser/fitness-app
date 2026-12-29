import { and, desc, eq, exists, gt, max, or, sql } from 'drizzle-orm';
import { DateTime } from 'luxon';
import { err, ok, type Result } from '@gymos/core';
import {
  ACTIVITY_LEVELS,
  clampToSafeKcal,
  computeTargets,
  KCAL_PER_KG,
  retargetMacros,
  type MacroTargets,
  type NutritionRefusal,
} from '@gymos/core/nutrition';
import { schema as s, type Db } from '@gymos/db';
import { weeklyDeltaKgFromManifest, type TenantManifest } from '../tenancy';

type Goal = typeof s.clientGoals.$inferSelect;

export type TargetsError =
  | { code: 'CLIENT_PROFILE_INCOMPLETE'; missing: string[] }
  | { code: 'NUTRITION_REFUSAL'; refusal: NutritionRefusal };

export const activeGoal = async (db: Db, clientId: string): Promise<Goal | undefined> => {
  const [goal] = await db
    .select()
    .from(s.clientGoals)
    .where(and(eq(s.clientGoals.clientId, clientId), eq(s.clientGoals.status, 'ACTIVE')))
    .limit(1);
  return goal;
};

const computeForToday = async (
  db: Db,
  manifest: TenantManifest,
  client: typeof s.clients.$inferSelect,
  goal: Goal,
): Promise<Result<{ targets: MacroTargets; tdee: number; weightKg: number }, TargetsError>> => {
  const { heightCm } = client;
  const activity = ACTIVITY_LEVELS.find((level) => level === client.activityLevel);
  if (heightCm === null || activity === undefined) {
    return err({
      code: 'CLIENT_PROFILE_INCOMPLETE',
      missing: [
        ...(heightCm === null ? ['heightCm'] : []),
        ...(activity === undefined ? ['activityLevel'] : []),
      ],
    });
  }

  const weightRows = await db
    .select({ weightKg: s.vitals.weightKg })
    .from(s.vitals)
    .where(
      and(
        eq(s.vitals.clientId, client.id),
        sql`${s.vitals.weightKg} is not null`,
        s.vitalsNotReplaced(s.vitals.id),
      ),
    )
    .orderBy(desc(s.vitals.recordedAt), desc(s.vitals.createdAt))
    .limit(1);
  const weightKg = weightRows[0]?.weightKg ?? goal.startWeightKg;

  const age =
    client.dob !== null && client.dob !== ''
      ? Math.floor(Math.abs(DateTime.fromISO(client.dob).diffNow('years').years))
      : 30;
  const weeklyDeltaKg = weeklyDeltaKgFromManifest(manifest, goal.preset, goal.rate);
  const computation = computeTargets(
    {
      sex: client.sex,
      ageYears: age > 0 ? age : 30,
      heightCm,
      weightKg,
      activity,
    },
    goal.preset,
    goal.rate,
    {
      ...(weeklyDeltaKg !== undefined ? { weeklyDeltaKg } : {}),
      ...(goal.targetKcal !== null ? { targetKcal: goal.targetKcal } : {}),
    },
  );
  if (!computation.ok) return err({ code: 'NUTRITION_REFUSAL', refusal: computation.error });
  const { targets, tdee } = computation.value;
  return ok({ targets, tdee, weightKg });
};

export const targetsForToday = async (
  ...args: Parameters<typeof computeForToday>
): Promise<Result<MacroTargets, TargetsError>> => {
  const computed = await computeForToday(...args);
  return computed.ok ? ok(computed.value.targets) : computed;
};

const checkInBehind = async (db: Db, goal: Goal, generationId: string): Promise<string | null> => {
  const { planGenerations: g, clientGoals, auditLog } = s;
  const [source] = await db
    .select({
      checkInId: sql<
        string | null
      >`coalesce(${g.inputs}->>'targetsCheckInId', ${g.inputs}->>'checkInId')`,
    })
    .from(g)
    .where(eq(g.id, generationId));
  const checkInId = source?.checkInId ?? null;
  if (checkInId === null) return null;

  const [applied] = await db
    .select({ at: max(g.createdAt) })
    .from(g)
    .where(
      and(
        eq(g.clientId, goal.clientId),
        eq(g.status, 'SUCCEEDED'),
        sql`${g.inputs}->>'checkInId' = ${checkInId}`,
        sql`${g.config}->>'replacesGenerationId' is null`,
      ),
    );
  if (!applied?.at) throw new Error(`check-in ${checkInId} has no applied generation`);

  const [newerGoal] = await db
    .select({ id: clientGoals.id })
    .from(clientGoals)
    .where(
      and(
        eq(clientGoals.id, goal.id),
        or(
          gt(clientGoals.createdAt, applied.at),
          exists(
            db
              .select({ id: auditLog.id })
              .from(auditLog)
              .where(
                and(
                  eq(auditLog.resourceType, 'client_goal'),
                  eq(auditLog.resourceId, goal.id),
                  eq(auditLog.action, 'goal.update'),
                  gt(auditLog.createdAt, applied.at),
                ),
              ),
          ),
        ),
      ),
    );
  return newerGoal ? null : checkInId;
};

export const targetsAfterLivePlan = async (
  db: Db,
  manifest: TenantManifest,
  client: typeof s.clients.$inferSelect,
  goal: Goal,
  live: { targets: MacroTargets; generationId: string | null },
): Promise<Result<{ targets: MacroTargets; targetsCheckInId: string | null }, TargetsError>> => {
  const computed = await computeForToday(db, manifest, client, goal);
  if (!computed.ok) return computed;
  const { targets, tdee, weightKg } = computed.value;
  const targetsCheckInId =
    live.generationId === null ? null : await checkInBehind(db, goal, live.generationId);
  if (targetsCheckInId === null) return ok({ targets, targetsCheckInId });
  const kcal = clampToSafeKcal(live.targets.kcal, tdee, client.sex, {
    weightKg,
    kcalPerKg: KCAL_PER_KG,
  });
  return ok({
    targets:
      kcal === live.targets.kcal ? live.targets : retargetMacros(live.targets, kcal, weightKg),
    targetsCheckInId,
  });
};
