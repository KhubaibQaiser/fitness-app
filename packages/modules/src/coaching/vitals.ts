import { and, desc, eq } from 'drizzle-orm';
import { nowIso, schema as s, toStrictIso, type Db, type DbOrTx } from '@gymos/db';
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

export const listVitals = async (db: Db, clientId: string, limit = 200) => {
  const rows = await db
    .select({ row: s.vitals, timezone: s.outlets.timezone })
    .from(s.vitals)
    .innerJoin(s.clients, eq(s.clients.id, s.vitals.clientId))
    .innerJoin(s.outlets, eq(s.outlets.id, s.clients.outletId))
    .where(eq(s.vitals.clientId, clientId))
    .orderBy(desc(s.vitals.recordedAt))
    .limit(limit);
  // Drivers emit SQL-format timestamps; clients get strict ISO, always. `recordedOn` is the
  // reading's day in the client's outlet, so a UI can show it without knowing that zone.
  return rows.map(({ row, timezone }) => ({
    ...row,
    recordedAt: toStrictIso(row.recordedAt),
    recordedOn: outletDayOf(row.recordedAt, timezone),
  }));
};

type VitalsPrincipal = { userId: string; outletId: string };

const vitalsValues = (principal: VitalsPrincipal, input: RecordVitalsInput) => ({
  outletId: principal.outletId,
  recordedAt: input.recordedAt ?? nowIso(),
  recordedBy: principal.userId,
  source: 'coach' as const,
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
});

export const recordVitals = async (
  db: DbOrTx,
  principal: VitalsPrincipal,
  clientId: string,
  input: RecordVitalsInput,
) => {
  const [row] = await db
    .insert(s.vitals)
    .values({ clientId, ...vitalsValues(principal, input) })
    .returning();
  if (!row) throw new Error('vitals insert failed');
  return row;
};

/** Rewrites one of the client's vitals entries with `input`, stored as `recordVitals` stores it. */
export const updateVitals = async (
  db: DbOrTx,
  principal: VitalsPrincipal,
  clientId: string,
  vitalsId: string,
  input: RecordVitalsInput,
) => {
  const [row] = await db
    .update(s.vitals)
    .set(vitalsValues(principal, input))
    .where(and(eq(s.vitals.id, vitalsId), eq(s.vitals.clientId, clientId)))
    .returning();
  if (!row) throw new Error(`vitals ${vitalsId} not found for client ${clientId}`);
  return row;
};

export const latestWeightKg = async (db: Db, clientId: string): Promise<number | null> => {
  const rows = await db
    .select({ weightKg: s.vitals.weightKg, recordedAt: s.vitals.recordedAt })
    .from(s.vitals)
    .where(eq(s.vitals.clientId, clientId))
    .orderBy(desc(s.vitals.recordedAt))
    .limit(50);
  for (const row of rows) {
    if (row.weightKg !== null) return row.weightKg;
  }
  return null;
};
