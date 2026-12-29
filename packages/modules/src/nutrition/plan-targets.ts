import { and, desc, eq, sql } from 'drizzle-orm';
import { DateTime } from 'luxon';
import { err, ok, type Result } from '@gymos/core';
import {
  ACTIVITY_LEVELS,
  computeTargets,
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

export const targetsForToday = async (
  db: Db,
  manifest: TenantManifest,
  client: typeof s.clients.$inferSelect,
  goal: Goal,
): Promise<Result<MacroTargets, TargetsError>> => {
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
  return ok(computation.value.targets);
};
