import { and, desc, eq, isNotNull, sql } from 'drizzle-orm';
import { DateTime } from 'luxon';
import { narrateAdjustment } from '@gymos/ai';
import { err, ok, type Result } from '@gymos/core';
import {
  evaluateProgress,
  type AdherenceRating,
  type AdjustmentRecommendation,
  type MacroTargets,
  type WeighIn,
} from '@gymos/core/nutrition';
import {
  dbTimestampToMillis,
  isoDate,
  nowIso,
  schema as s,
  type Db,
  type DbOrTx,
  type MarkSaved,
  type Tx,
} from '@gymos/db';
import { hasMedicalFlags } from '@gymos/db/schema';
import { notify } from '../notifications';
import { writeAudit } from '../shared/audit';
import { measuredAtForClient, zoneForClient } from './date-limits';
import { outletDayOf } from './outlet-day';
import { recordVitals, type RecordVitalsInput } from './vitals';

/** Rulings O9: today's weight and the week's adherence are always required. */
export type CompleteCheckInInput = {
  checkInId?: string | undefined;
  vitals: RecordVitalsInput & { weightKg: number };
  adherenceRating: 1 | 2 | 3 | 4 | 5;
  coachNotes?: string | undefined;
};

/** The readings a check-in edit carries over when the request leaves them out (S07 fix round 1). */
const READINGS = [
  'bodyFatPct',
  'muscleMassKg',
  'chestCm',
  'waistCm',
  'hipCm',
  'armCm',
  'armLeftCm',
  'armRightCm',
  'thighCm',
  'thighLeftCm',
  'thighRightCm',
  'restingHr',
  'bpSystolic',
  'bpDiastolic',
  'notes',
] as const satisfies readonly (keyof RecordVitalsInput)[];

/** An edit: a reading left out keeps its stored value, `null` clears it; the same for `coachNotes`. */
export type UpdateCheckInInput = {
  vitals: { [K in keyof RecordVitalsInput]?: RecordVitalsInput[K] | null } & {
    weightKg?: number | undefined;
  };
  adherenceRating: 1 | 2 | 3 | 4 | 5;
  coachNotes?: string | null | undefined;
};

export type CheckInError =
  | { code: 'NO_DUE_CHECKIN' }
  | { code: 'CHECKIN_ALREADY_COMPLETED' }
  | { code: 'NO_ACTIVE_GOAL' }
  | { code: 'CLIENT_NOT_FOUND' }
  | { code: 'CLIENT_PROFILE_INCOMPLETE'; missing: string[] }
  | { code: 'NOT_FOUND' }
  | { code: 'NOT_COMPLETED' }
  | { code: 'WEIGHT_REQUIRED' };

export type CompletedCheckIn = {
  checkInId: string;
  verdict: AdjustmentRecommendation & {
    narrative?: {
      title: string;
      coachSummary: string;
      clientSummary: string;
    };
  };
  vitalsId: string | null;
};

const DEFAULT_TARGETS: MacroTargets = {
  kcal: 2000,
  proteinG: 150,
  fatG: 65,
  carbsG: 180,
  fiberG: 28,
};

/** Check-in calendar day as a UTC instant (noon so the date is unambiguous). */
const checkInAsOf = (scheduledFor: string): DateTime =>
  DateTime.fromISO(scheduledFor, { zone: 'utc' }).plus({ hours: 12 });

type VitalSample = {
  id: string;
  recordedAt: string;
  weightKg: number | null;
  restingHr: number | null;
};

type CheckInSample = {
  scheduledFor: string;
  vitalsId: string | null;
  weightKg: number | null;
  adherenceRating: number | null;
};

/**
 * Weekly check-in weights are observations of that scheduled week, even if the
 * coach submitted several catch-up check-ins in one sitting (wall-clock
 * `recordedAt` then collapses onto a single day and the engine reports
 * INSUFFICIENT_DATA for lack of span). Unlinked vitals count up to the end of the scheduled day
 * at the outlet and keep their own timestamps, capped at the check-in's.
 */
const assembleWeighIns = (
  vitals: readonly VitalSample[],
  completedCheckIns: readonly CheckInSample[],
  scheduledFor: string,
  zone: string,
): WeighIn[] => {
  const asOfMs = checkInAsOf(scheduledFor).toMillis();
  const linkedIds = new Set(
    completedCheckIns.flatMap((row) => (row.vitalsId === null ? [] : [row.vitalsId])),
  );
  const fromCheckIns = completedCheckIns.flatMap((row) => {
    if (row.weightKg === null) return [];
    const t = checkInAsOf(row.scheduledFor).toMillis();
    return t <= asOfMs ? [{ t, weightKg: row.weightKg }] : [];
  });
  const fromVitals = vitals.flatMap((row) => {
    if (row.weightKg === null || linkedIds.has(row.id)) return [];
    if (outletDayOf(row.recordedAt, zone) > scheduledFor) return [];
    return [{ t: Math.min(dbTimestampToMillis(row.recordedAt), asOfMs), weightKg: row.weightKg }];
  });
  return [...fromVitals, ...fromCheckIns];
};

const assembleAdherence = (
  completedCheckIns: readonly CheckInSample[],
  asOfMs: number,
): AdherenceRating[] =>
  completedCheckIns.flatMap(({ scheduledFor, adherenceRating }) => {
    const t = checkInAsOf(scheduledFor).toMillis();
    return adherenceRating === null || t > asOfMs ? [] : [{ t, rating: adherenceRating }];
  });

const loadVitalSamples = (db: DbOrTx, clientId: string) =>
  db
    .select({
      id: s.vitals.id,
      recordedAt: s.vitals.recordedAt,
      weightKg: s.vitals.weightKg,
      restingHr: s.vitals.restingHr,
    })
    .from(s.vitals)
    .where(and(eq(s.vitals.clientId, clientId), s.vitalsNotReplaced(s.vitals.id)))
    .orderBy(s.vitals.recordedAt, s.vitals.createdAt);

const loadKcalUnchangedSince = async (
  db: DbOrTx,
  clientId: string,
  scheduledFor: string,
  zone: string,
): Promise<number | undefined> => {
  const stamped = await db
    .select({ targets: s.mealPlans.targets, at: sql<string>`${s.mealPlans.publishedAt}` })
    .from(s.mealPlans)
    .where(and(eq(s.mealPlans.clientId, clientId), isNotNull(s.mealPlans.publishedAt)));
  const logged = await db
    .select({ targets: s.mealPlans.targets, at: s.auditLog.createdAt })
    .from(s.auditLog)
    .innerJoin(s.mealPlans, eq(s.mealPlans.id, s.auditLog.resourceId))
    .where(
      and(
        eq(s.mealPlans.clientId, clientId),
        eq(s.auditLog.resourceType, 'meal_plan'),
        eq(s.auditLog.action, 'plan.publish'),
      ),
    );
  const publishes = [...stamped, ...logged]
    .map(({ targets, at }) => ({
      kcal: targets.kcal,
      at: dbTimestampToMillis(at),
      day: outletDayOf(at, zone),
    }))
    .filter((p) => p.day <= scheduledFor)
    .sort((a, b) => b.at - a.at);
  const changed = publishes.findIndex((p) => p.kcal !== publishes[0]?.kcal);
  const since = publishes.at(changed === -1 ? -1 : changed - 1);
  return since === undefined ? undefined : DateTime.fromISO(since.day, { zone }).toMillis();
};

const loadCompletedCheckIns = (db: DbOrTx, clientId: string) =>
  db
    .select({
      scheduledFor: s.checkIns.scheduledFor,
      vitalsId: s.checkIns.vitalsId,
      weightKg: s.vitals.weightKg,
      adherenceRating: s.checkIns.adherenceRating,
    })
    .from(s.checkIns)
    .leftJoin(s.vitals, eq(s.checkIns.vitalsId, s.vitals.id))
    .where(and(eq(s.checkIns.clientId, clientId), eq(s.checkIns.status, 'COMPLETED')));

const attentionReasonsFor = (verdict: AdjustmentRecommendation) =>
  verdict.type === 'REFER_REVIEW'
    ? [{ code: 'RED_FLAG', weight: 100, since: nowIso() }]
    : verdict.type === 'ADJUST_TARGETS' || verdict.type === 'ADHERENCE_FOCUS'
      ? [{ code: 'OFF_TRACK', weight: 60, since: nowIso() }]
      : [];

const upsertAttention = async (tx: Tx, clientId: string, verdict: AdjustmentRecommendation) => {
  const reasons = attentionReasonsFor(verdict);
  await tx
    .insert(s.clientAttention)
    .values({
      clientId,
      score: reasons[0]?.weight ?? 0,
      reasons,
      computedAt: nowIso(),
    })
    .onConflictDoUpdate({
      target: s.clientAttention.clientId,
      set: { score: reasons[0]?.weight ?? 0, reasons, computedAt: nowIso() },
    });
};

const lockAttention = (tx: Tx, clientId: string) =>
  tx
    .insert(s.clientAttention)
    .values({ clientId, score: 0, reasons: [], computedAt: nowIso() })
    .onConflictDoUpdate({ target: s.clientAttention.clientId, set: { clientId } });

const lastCompletedId = async (tx: Tx, clientId: string): Promise<string | undefined> => {
  const [last] = await tx
    .select({ id: s.checkIns.id })
    .from(s.checkIns)
    .where(and(eq(s.checkIns.clientId, clientId), eq(s.checkIns.status, 'COMPLETED')))
    .orderBy(sql`${s.checkIns.completedAt} desc nulls last`, desc(s.checkIns.scheduledFor))
    .limit(1);
  return last?.id;
};

type Completed = {
  checkInId: string;
  clientName: string;
  verdict: AdjustmentRecommendation;
  narrative: ReturnType<typeof narrateAdjustment>;
  vitalsId: string;
};

const nextDueId = async (tx: Tx, clientId: string): Promise<string | undefined> => {
  const [next] = await tx
    .select({ id: s.checkIns.id })
    .from(s.checkIns)
    .where(and(eq(s.checkIns.clientId, clientId), eq(s.checkIns.status, 'DUE')))
    .orderBy(s.checkIns.scheduledFor)
    .limit(1);
  return next?.id;
};

export const completeCheckIn = async (
  db: Db,
  principal: { userId: string; coachId: string; outletId: string },
  clientId: string,
  input: CompleteCheckInInput,
  markSaved?: MarkSaved,
): Promise<Result<CompletedCheckIn, CheckInError>> => {
  const completed = await db.transaction(async (tx): Promise<Result<Completed, CheckInError>> => {
    const [client] = await tx.select().from(s.clients).where(eq(s.clients.id, clientId)).limit(1);
    if (!client) return err({ code: 'CLIENT_NOT_FOUND' });

    const checkInId = input.checkInId ?? (await nextDueId(tx, clientId));
    if (checkInId === undefined) return err({ code: 'NO_DUE_CHECKIN' });

    const [goal] = await tx
      .select()
      .from(s.clientGoals)
      .where(and(eq(s.clientGoals.clientId, clientId), eq(s.clientGoals.status, 'ACTIVE')))
      .limit(1)
      .for('no key update');

    const [due] = await tx
      .select()
      .from(s.checkIns)
      .where(and(eq(s.checkIns.clientId, clientId), eq(s.checkIns.id, checkInId)))
      .limit(1)
      .for('update');
    if (!due) return err({ code: 'NOT_FOUND' });
    if (due.status === 'COMPLETED' && input.checkInId !== undefined)
      return err({ code: 'CHECKIN_ALREADY_COMPLETED' });
    if (due.status !== 'DUE') return err({ code: 'NO_DUE_CHECKIN' });

    if (goal?.id !== due.goalId) return err({ code: 'NO_ACTIVE_GOAL' });
    const { heightCm } = client;
    if (heightCm === null) return err({ code: 'CLIENT_PROFILE_INCOMPLETE', missing: ['heightCm'] });

    // 1. Record the new vitals so they join the analysis window.
    // Stamp a late one at the check-in date, not wall-clock now — catch-up submissions
    // would otherwise collapse onto one day and fail minSpanDays.
    const asOf = checkInAsOf(due.scheduledFor);
    const { id: vitalsId } = await recordVitals(tx, principal, clientId, {
      ...input.vitals,
      recordedAt:
        input.vitals.recordedAt ?? (await measuredAtForClient(tx, clientId, due.scheduledFor)),
    });

    // 2. Assemble the adaptive-engine input.
    const zone = await zoneForClient(tx, clientId);
    const history = await loadVitalSamples(tx, clientId);
    const completedCheckIns = [
      ...(await loadCompletedCheckIns(tx, clientId)),
      {
        scheduledFor: due.scheduledFor,
        vitalsId,
        weightKg: input.vitals.weightKg,
        adherenceRating: input.adherenceRating,
      },
    ];
    const weighIns = assembleWeighIns(history, completedCheckIns, due.scheduledFor, zone);
    const adherenceRatings = assembleAdherence(completedCheckIns, asOf.toMillis());
    const baselineRestingHr = history.find((v) => v.restingHr !== null)?.restingHr ?? undefined;

    const [publishedPlan] = await tx
      .select({ targets: s.mealPlans.targets })
      .from(s.mealPlans)
      .where(and(eq(s.mealPlans.clientId, clientId), eq(s.mealPlans.status, 'PUBLISHED')))
      .limit(1);
    const currentTargets = publishedPlan?.targets ?? goal.initialTargets ?? DEFAULT_TARGETS;

    const latestWeight =
      [...weighIns].sort((a, b) => a.t - b.t).at(-1)?.weightKg ?? goal.startWeightKg;

    const kcalUnchangedSince = await loadKcalUnchangedSince(tx, clientId, due.scheduledFor, zone);
    const verdict = evaluateProgress({
      sex: client.sex,
      weightKg: latestWeight,
      heightCm,
      goal: {
        preset: goal.preset,
        rate: goal.rate,
        expectedWeeklyDeltaKg: goal.expectedWeeklyDeltaKg,
      },
      currentTargets,
      tdeeEstimate: goal.tdeeEstimate ?? Math.round(currentTargets.kcal * 1.2),
      weighIns,
      ...(kcalUnchangedSince === undefined ? {} : { kcalUnchangedSince }),
      adherenceRatings,
      hasMedicalFlags: hasMedicalFlags(client.medicalFlags),
      ...(input.vitals.bpSystolic !== undefined || input.vitals.restingHr !== undefined
        ? {
            vitals: {
              ...(input.vitals.bpSystolic !== undefined
                ? { bpSystolic: input.vitals.bpSystolic }
                : {}),
              ...(input.vitals.bpDiastolic !== undefined
                ? { bpDiastolic: input.vitals.bpDiastolic }
                : {}),
              ...(input.vitals.restingHr !== undefined
                ? { restingHr: input.vitals.restingHr }
                : {}),
              ...(baselineRestingHr !== undefined ? { baselineRestingHr } : {}),
            },
          }
        : {}),
      now: asOf.toMillis(),
    });

    const narrative = narrateAdjustment(verdict, { mode: 'fallback', verbosity: 'terse' });
    const engineOutput = { ...verdict, narrative };

    // 3. Persist: complete this check-in, schedule the next one.
    await tx
      .update(s.checkIns)
      .set({
        completedAt: nowIso(),
        vitalsId,
        adherenceRating: input.adherenceRating,
        coachNotes: input.coachNotes ?? null,
        engineOutput,
        status: 'COMPLETED',
      })
      .where(eq(s.checkIns.id, due.id));

    const nextDate = DateTime.fromISO(due.scheduledFor).plus({ weeks: 1 });
    await tx.insert(s.checkIns).values({
      clientId,
      outletId: goal.outletId,
      goalId: goal.id,
      scheduledFor: isoDate(nextDate),
      status: 'DUE',
    });

    await upsertAttention(tx, clientId, verdict);

    await writeAudit(tx, {
      actorUserId: principal.userId,
      actorRole: 'COACH',
      action: 'checkin.complete',
      resourceType: 'check_in',
      resourceId: due.id,
      after: { verdict: verdict.type },
    });

    await markSaved?.(tx);
    return ok({ checkInId: due.id, clientName: client.name, verdict, narrative, vitalsId });
  });
  if (!completed.ok) return completed;
  const { checkInId, clientName, verdict, narrative, vitalsId } = completed.value;

  if (verdict.type === 'REFER_REVIEW') {
    await notify(db, {
      recipientUserId: principal.userId,
      type: 'RED_FLAG',
      priority: 'HIGH',
      payload: { clientId, clientName, flags: verdict.flags },
      deepLink: `/clients/${clientId}`,
    });
  } else if (verdict.type === 'ADJUST_TARGETS' || verdict.type === 'ADHERENCE_FOCUS') {
    await notify(db, {
      recipientUserId: principal.userId,
      type: 'OFF_TRACK',
      payload: { clientId, clientName, verdict: verdict.type },
      deepLink: `/clients/${clientId}`,
    });
  }

  return ok({ checkInId, verdict: { ...verdict, narrative }, vitalsId });
};

/** Update a completed check-in's inputs and re-run the adaptive engine (no new DUE). */
export const updateAndRerunCheckIn = async (
  db: Db,
  principal: { userId: string; coachId: string; outletId: string },
  checkInId: string,
  input: UpdateCheckInInput,
): Promise<Result<CompletedCheckIn, CheckInError>> => {
  // One lock for the whole edit: a second edit of this check-in waits here, then merges with
  // the row this one linked and runs the engine on it. Row locks as in plans.ts and clients.ts.
  return db.transaction(async (tx): Promise<Result<CompletedCheckIn, CheckInError>> => {
    const [checkIn] = await tx
      .select()
      .from(s.checkIns)
      .where(eq(s.checkIns.id, checkInId))
      .limit(1)
      .for('update');
    if (!checkIn) return err({ code: 'NOT_FOUND' });
    if (checkIn.status !== 'COMPLETED') return err({ code: 'NOT_COMPLETED' });

    const clientId = checkIn.clientId;
    const [client] = await tx.select().from(s.clients).where(eq(s.clients.id, clientId)).limit(1);
    if (!client) return err({ code: 'CLIENT_NOT_FOUND' });

    const [goal] = await tx
      .select()
      .from(s.clientGoals)
      .where(eq(s.clientGoals.id, checkIn.goalId))
      .limit(1);
    if (!goal) return err({ code: 'NO_ACTIVE_GOAL' });
    const { heightCm } = client;
    if (heightCm === null) return err({ code: 'CLIENT_PROFILE_INCOMPLETE', missing: ['heightCm'] });

    const asOf = checkInAsOf(checkIn.scheduledFor);
    const asOfMs = asOf.toMillis();

    // A reading the edit leaves out keeps the linked row's value, so a re-run never drops it.
    const [linked] = checkIn.vitalsId
      ? await tx.select().from(s.vitals).where(eq(s.vitals.id, checkIn.vitalsId)).limit(1)
      : [];
    const weightKg = input.vitals.weightKg ?? linked?.weightKg ?? undefined;
    if (weightKg === undefined) return err({ code: 'WEIGHT_REQUIRED' });
    const sameWeight = linked?.weightKg === Number(weightKg.toFixed(2)) ? linked : undefined;
    const vitals = {
      ...(Object.fromEntries(
        READINGS.map((key) => [
          key,
          (input.vitals[key] === undefined ? linked?.[key] : input.vitals[key]) ?? undefined,
        ]),
      ) as RecordVitalsInput),
      weightKg,
      recordedAt:
        input.vitals.recordedAt ??
        sameWeight?.recordedAt ??
        (await measuredAtForClient(tx, clientId, checkIn.scheduledFor)),
    };
    // The new row replaces the linked one, which stays as it was. Linking in the same
    // transaction keeps the check-in on a row that nothing replaces.
    const row = await recordVitals(
      tx,
      principal,
      clientId,
      vitals,
      checkIn.vitalsId,
      sameWeight?.createdAt,
    );
    await tx.update(s.checkIns).set({ vitalsId: row.id }).where(eq(s.checkIns.id, checkIn.id));
    const vitalsId = row.id;

    const zone = await zoneForClient(tx, clientId);
    const history = await loadVitalSamples(tx, clientId);
    const completed = (await loadCompletedCheckIns(tx, clientId)).map((row) =>
      row.scheduledFor === checkIn.scheduledFor
        ? {
            scheduledFor: row.scheduledFor,
            vitalsId,
            weightKg,
            adherenceRating: input.adherenceRating,
          }
        : row,
    );
    const weighIns = assembleWeighIns(history, completed, checkIn.scheduledFor, zone);
    const adherenceRatings = assembleAdherence(completed, asOfMs);
    const baselineRestingHr =
      history.find((v) => {
        if (v.restingHr === null) return false;
        return dbTimestampToMillis(v.recordedAt) <= asOfMs;
      })?.restingHr ?? undefined;

    const coachNotes = input.coachNotes === undefined ? checkIn.coachNotes : input.coachNotes;

    const [publishedPlan] = await tx
      .select({ targets: s.mealPlans.targets })
      .from(s.mealPlans)
      .where(and(eq(s.mealPlans.clientId, clientId), eq(s.mealPlans.status, 'PUBLISHED')))
      .limit(1);
    const currentTargets = publishedPlan?.targets ?? goal.initialTargets ?? DEFAULT_TARGETS;

    const latestWeight =
      [...weighIns].sort((a, b) => a.t - b.t).at(-1)?.weightKg ?? goal.startWeightKg;

    const kcalUnchangedSince = await loadKcalUnchangedSince(
      tx,
      clientId,
      checkIn.scheduledFor,
      zone,
    );
    const verdict = evaluateProgress({
      sex: client.sex,
      weightKg: latestWeight,
      heightCm,
      goal: {
        preset: goal.preset,
        rate: goal.rate,
        expectedWeeklyDeltaKg: goal.expectedWeeklyDeltaKg,
      },
      currentTargets,
      tdeeEstimate: goal.tdeeEstimate ?? Math.round(currentTargets.kcal * 1.2),
      weighIns,
      ...(kcalUnchangedSince === undefined ? {} : { kcalUnchangedSince }),
      adherenceRatings,
      hasMedicalFlags: hasMedicalFlags(client.medicalFlags),
      ...(vitals.bpSystolic !== undefined || vitals.restingHr !== undefined
        ? {
            vitals: {
              ...(vitals.bpSystolic !== undefined ? { bpSystolic: vitals.bpSystolic } : {}),
              ...(vitals.bpDiastolic !== undefined ? { bpDiastolic: vitals.bpDiastolic } : {}),
              ...(vitals.restingHr !== undefined ? { restingHr: vitals.restingHr } : {}),
              ...(baselineRestingHr !== undefined ? { baselineRestingHr } : {}),
            },
          }
        : {}),
      now: asOfMs,
    });

    const narrative = narrateAdjustment(verdict, { mode: 'fallback', verbosity: 'terse' });
    const engineOutput = { ...verdict, narrative };

    await tx
      .update(s.checkIns)
      .set({
        vitalsId,
        adherenceRating: input.adherenceRating,
        coachNotes,
        engineOutput,
      })
      .where(eq(s.checkIns.id, checkIn.id));

    await lockAttention(tx, clientId);
    if ((await lastCompletedId(tx, clientId)) === checkIn.id)
      await upsertAttention(tx, clientId, verdict);

    await writeAudit(tx, {
      actorUserId: principal.userId,
      actorRole: 'COACH',
      action: 'checkin.rerun',
      resourceType: 'check_in',
      resourceId: checkIn.id,
      after: { verdict: verdict.type },
    });

    return ok({ checkInId: checkIn.id, verdict: { ...verdict, narrative }, vitalsId });
  });
};

/** CheckIn contract fields plus optional linked vitals.weightKg. */
const checkInWithWeightSelect = {
  id: s.checkIns.id,
  clientId: s.checkIns.clientId,
  goalId: s.checkIns.goalId,
  scheduledFor: s.checkIns.scheduledFor,
  completedAt: s.checkIns.completedAt,
  vitalsId: s.checkIns.vitalsId,
  adherenceRating: s.checkIns.adherenceRating,
  coachNotes: s.checkIns.coachNotes,
  engineOutput: s.checkIns.engineOutput,
  status: s.checkIns.status,
  weightKg: s.vitals.weightKg,
} as const;

export const listCheckIns = async (db: Db, clientId: string, limit = 50) =>
  db
    .select(checkInWithWeightSelect)
    .from(s.checkIns)
    .leftJoin(s.vitals, eq(s.checkIns.vitalsId, s.vitals.id))
    .where(eq(s.checkIns.clientId, clientId))
    .orderBy(desc(s.checkIns.scheduledFor))
    .limit(limit);

export const getCheckIn = async (db: Db, checkInId: string) => {
  const [row] = await db.select().from(s.checkIns).where(eq(s.checkIns.id, checkInId)).limit(1);
  return row ?? null;
};

/** Check-in row plus the linked readings the edit form pre-fills (S07 fix round 1). */
export const getCheckInDetail = async (db: Db, checkInId: string) => {
  const [row] = await db
    .select({
      ...checkInWithWeightSelect,
      restingHr: s.vitals.restingHr,
      bpSystolic: s.vitals.bpSystolic,
      bpDiastolic: s.vitals.bpDiastolic,
      bodyFatPct: s.vitals.bodyFatPct,
      muscleMassKg: s.vitals.muscleMassKg,
      waistCm: s.vitals.waistCm,
      hipCm: s.vitals.hipCm,
      chestCm: s.vitals.chestCm,
    })
    .from(s.checkIns)
    .leftJoin(s.vitals, eq(s.checkIns.vitalsId, s.vitals.id))
    .where(eq(s.checkIns.id, checkInId))
    .limit(1);
  return row ?? null;
};
