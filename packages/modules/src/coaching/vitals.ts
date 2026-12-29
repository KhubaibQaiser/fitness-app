import { and, desc, eq, type SQL } from 'drizzle-orm';
import { nowIso, schema as s, toStrictIso, type Db, type DbOrTx, type MarkSaved } from '@gymos/db';
import { measuredAtForClient, notAheadOfServer } from './date-limits';
import { outletDayOf } from './outlet-day';

export type RecordVitalsInput = {
  recordedAt?: string | undefined;
  weightKg?: number | undefined;
  bodyFatPct?: number | undefined;
  muscleMassKg?: number | undefined;
  chestCm?: number | undefined;
  waistCm?: number | undefined;
  hipCm?: number | undefined;
  armCm?: number | undefined;
  armLeftCm?: number | undefined;
  armRightCm?: number | undefined;
  thighCm?: number | undefined;
  thighLeftCm?: number | undefined;
  thighRightCm?: number | undefined;
  restingHr?: number | undefined;
  bpSystolic?: number | undefined;
  bpDiastolic?: number | undefined;
  notes?: string | undefined;
};

export const listVitals = async (db: DbOrTx, clientId: string, limit = 200) => {
  const rows = await db
    .select({ row: s.vitals, timezone: s.outlets.timezone })
    .from(s.vitals)
    .innerJoin(s.clients, eq(s.clients.id, s.vitals.clientId))
    .innerJoin(s.outlets, eq(s.outlets.id, s.clients.outletId))
    .where(and(eq(s.vitals.clientId, clientId), s.vitalsNotReplaced(s.vitals.id)))
    .orderBy(desc(s.vitals.recordedAt), desc(s.vitals.createdAt))
    .limit(limit);
  // Drivers emit SQL-format timestamps; clients get strict ISO, always. `recordedOn` is the
  // reading's day in the client's outlet, so a UI can show it without knowing that zone.
  return rows.map(({ row, timezone }) => ({
    ...row,
    recordedAt: toStrictIso(row.recordedAt),
    recordedOn: outletDayOf(row.recordedAt, timezone),
  }));
};

export const recordVitals = async (
  db: DbOrTx,
  principal: { userId: string; outletId: string },
  clientId: string,
  input: Omit<RecordVitalsInput, 'recordedAt'> & { recordedAt?: string | SQL | undefined },
  /** The row this reading replaces (a check-in re-run); that row is left as it is. */
  replacesId: string | null = null,
  savedAt?: string,
) => {
  const [row] = await db
    .insert(s.vitals)
    .values({
      clientId,
      replacesId,
      ...(savedAt === undefined ? {} : { createdAt: savedAt }),
      outletId: principal.outletId,
      recordedAt: input.recordedAt ?? nowIso(),
      recordedBy: principal.userId,
      source: 'coach',
      weightKg: input.weightKg ?? null,
      bodyFatPct: input.bodyFatPct ?? null,
      muscleMassKg: input.muscleMassKg ?? null,
      chestCm: input.chestCm ?? null,
      waistCm: input.waistCm ?? null,
      hipCm: input.hipCm ?? null,
      armCm: input.armCm ?? null,
      armLeftCm: input.armLeftCm ?? null,
      armRightCm: input.armRightCm ?? null,
      thighCm: input.thighCm ?? null,
      thighLeftCm: input.thighLeftCm ?? null,
      thighRightCm: input.thighRightCm ?? null,
      restingHr: input.restingHr ?? null,
      bpSystolic: input.bpSystolic ?? null,
      bpDiastolic: input.bpDiastolic ?? null,
      notes: input.notes ?? null,
    })
    .returning();
  if (!row) throw new Error('vitals insert failed');
  return row;
};

export const saveVitals = async (
  db: Db,
  principal: { userId: string; outletId: string },
  clientId: string,
  { recordedAt, recordedOn, ...readings }: RecordVitalsInput & { recordedOn?: string | undefined },
  markSaved?: MarkSaved,
) =>
  db.transaction(async (tx) => {
    const sentAt = recordedAt === undefined ? undefined : notAheadOfServer(recordedAt);
    const row = await recordVitals(tx, principal, clientId, {
      ...readings,
      recordedAt:
        recordedOn === undefined ? sentAt : await measuredAtForClient(tx, clientId, recordedOn),
    });
    await markSaved?.(tx);
    return row;
  });

export const latestWeightKg = async (db: DbOrTx, clientId: string): Promise<number | null> => {
  const rows = await db
    .select({ weightKg: s.vitals.weightKg, recordedAt: s.vitals.recordedAt })
    .from(s.vitals)
    .where(and(eq(s.vitals.clientId, clientId), s.vitalsNotReplaced(s.vitals.id)))
    .orderBy(desc(s.vitals.recordedAt), desc(s.vitals.createdAt))
    .limit(50);
  for (const row of rows) {
    if (row.weightKg !== null) return row.weightKg;
  }
  return null;
};
