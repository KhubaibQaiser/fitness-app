import { and, desc, eq, exists, gt, isNotNull, or, sql } from 'drizzle-orm';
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

const CALORIE_CHOICES = ['preset', 'rate', 'activityLevel', 'startWeightKg'] as const;

const changesCalories = or(
  ...CALORIE_CHOICES.map(
    (key) =>
      sql`${s.auditLog.before}->${key}::text is distinct from ${s.auditLog.after}->${key}::text`,
  ),
  and(
    sql`${s.auditLog.before}#>'{targets,kcal}' is distinct from ${s.auditLog.after}#>'{targets,kcal}'`,
    or(
      sql`coalesce((${s.auditLog.before}->>'kcalOverridden')::boolean, true)`,
      sql`(${s.auditLog.after}->>'kcalOverridden')::boolean`,
    ),
  ),
);

const checkInGeneration = async (db: Db, goal: Goal, generationId: string) => {
  const { planGenerations: g, clientGoals, auditLog } = s;
  const [origin] = await db
    .select({ id: g.id, at: g.createdAt })
    .from(g)
    .where(
      and(
        isNotNull(sql`${g.inputs}->>'checkInId'`),
        sql`${g.id} = (
          with recursive line as (
            select id, coalesce(inputs->>'targetsGenerationId', config->>'replacesGenerationId')::uuid as source
            from plan_generations where id = ${generationId}
            union all
            select p.id, coalesce(p.inputs->>'targetsGenerationId', p.config->>'replacesGenerationId')::uuid
            from plan_generations p join line on p.id = line.source
          )
          select id from line where source is null
        )`,
      ),
    );
  if (!origin) return null;

  const [newerGoal] = await db
    .select({ id: clientGoals.id })
    .from(clientGoals)
    .where(
      and(
        eq(clientGoals.id, goal.id),
        or(
          gt(clientGoals.createdAt, origin.at),
          exists(
            db
              .select({ id: auditLog.id })
              .from(auditLog)
              .where(
                and(
                  eq(auditLog.resourceType, 'client_goal'),
                  eq(auditLog.resourceId, goal.id),
                  eq(auditLog.action, 'goal.update'),
                  gt(auditLog.createdAt, origin.at),
                  changesCalories,
                ),
              ),
          ),
        ),
      ),
    );
  return newerGoal ? null : origin.id;
};

export const targetsAfterLivePlan = async (
  db: Db,
  manifest: TenantManifest,
  client: typeof s.clients.$inferSelect,
  goal: Goal,
  live: { targets: MacroTargets; generationId: string | null },
): Promise<Result<{ targets: MacroTargets; targetsGenerationId: string | null }, TargetsError>> => {
  const computed = await computeForToday(db, manifest, client, goal);
  if (!computed.ok) return computed;
  const { targets, tdee, weightKg } = computed.value;
  const targetsGenerationId =
    live.generationId === null ? null : await checkInGeneration(db, goal, live.generationId);
  if (targetsGenerationId === null) return ok({ targets, targetsGenerationId });
  const kcal = clampToSafeKcal(live.targets.kcal, tdee, client.sex, {
    weightKg,
    kcalPerKg: KCAL_PER_KG,
  });
  return ok({
    targets:
      kcal === live.targets.kcal ? live.targets : retargetMacros(live.targets, kcal, weightKg),
    targetsGenerationId,
  });
};
