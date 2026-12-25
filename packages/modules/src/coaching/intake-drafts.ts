import { and, desc, eq, gt, lte, sql } from 'drizzle-orm';
import { DateTime } from 'luxon';
import { err, ok, type Result } from '@gymos/core';
import {
  iso,
  parseDbTimestamp,
  schema as s,
  toStrictIso,
  type Db,
  type DbOrTx,
  type MarkSaved,
} from '@gymos/db';

/** Rulings O7: a draft lives this many days after its last save. */
export const INTAKE_DRAFT_TTL_DAYS = 30;
/** The cap on a draft's `data`, serialized as JSON, in bytes. */
export const INTAKE_DRAFT_MAX_BYTES = 32 * 1024;

/** The onboarding fields saved so far. The API checks their shape; the signature is never one. */
export type IntakeDraftData = Record<string, unknown>;

export type IntakeDraftInput = { step: number; data: IntakeDraftData };

export type IntakeDraftSummary = {
  id: string;
  /** `data.client.name`, trimmed; null when empty. */
  clientName: string | null;
  step: number;
  /** The last save, ISO 8601. */
  updatedAt: string;
  /** `updatedAt` plus 30 days, ISO 8601. */
  expiresAt: string;
};

export type IntakeDraft = IntakeDraftSummary & { data: IntakeDraftData };

export type IntakeDraftError = { code: 'DRAFT_TOO_LARGE' } | { code: 'NOT_FOUND' };

const t = s.intakeDrafts;

type DraftOwner = { coachId: string; orgId: string };

const liveFor = ({ coachId, orgId }: DraftOwner, now: DateTime) =>
  and(
    eq(t.coachId, coachId),
    sql`${t.outletId} in (select o.id from outlets o where o.org_id = ${orgId})`,
    gt(t.updatedAt, iso(now.minus({ days: INTAKE_DRAFT_TTL_DAYS }))),
  );

/** `data.client.name`, trimmed; null when it is missing or blank. */
const nameOf = (raw: unknown): string | null => {
  const name = typeof raw === 'string' ? raw.trim() : '';
  return name === '' ? null : name;
};

const summaryColumns = {
  id: t.id,
  name: sql<string | null>`${t.data} #>> '{client,name}'`,
  step: t.step,
  updatedAt: t.updatedAt,
};

const toSummary = (row: {
  id: string;
  name: unknown;
  step: number;
  updatedAt: string;
}): IntakeDraftSummary => ({
  id: row.id,
  clientName: nameOf(row.name),
  step: row.step,
  updatedAt: toStrictIso(row.updatedAt),
  expiresAt: iso(parseDbTimestamp(row.updatedAt).toUTC().plus({ days: INTAKE_DRAFT_TTL_DAYS })),
});

const toDraft = (row: typeof t.$inferSelect): IntakeDraft => ({
  ...toSummary({ ...row, name: (row.data.client as { name?: unknown } | undefined)?.name }),
  data: row.data,
});

const tooLarge = (data: IntakeDraftData): boolean =>
  Buffer.byteLength(JSON.stringify(data), 'utf8') > INTAKE_DRAFT_MAX_BYTES;

/** The coach's live drafts, newest save first. */
export const listIntakeDrafts = async (
  db: Db,
  owner: DraftOwner,
  now: DateTime = DateTime.utc(),
): Promise<IntakeDraftSummary[]> =>
  (
    await db
      .select(summaryColumns)
      .from(t)
      .where(liveFor(owner, now))
      .orderBy(desc(t.updatedAt), desc(t.id))
  ).map(toSummary);

/** One live draft of the coach's, or null: another coach's, missing and expired look the same. */
export const getIntakeDraft = async (
  db: Db,
  owner: DraftOwner,
  draftId: string,
): Promise<IntakeDraft | null> => {
  const [row] = await db
    .select()
    .from(t)
    .where(and(eq(t.id, draftId), liveFor(owner, DateTime.utc())))
    .limit(1);
  return row === undefined ? null : toDraft(row);
};

export const createIntakeDraft = async (
  db: Db,
  principal: { coachId: string; outletId: string },
  input: IntakeDraftInput,
  markSaved?: MarkSaved,
): Promise<Result<IntakeDraft, IntakeDraftError>> => {
  if (tooLarge(input.data)) return err({ code: 'DRAFT_TOO_LARGE' });
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(t)
      .values({
        coachId: principal.coachId,
        outletId: principal.outletId,
        step: input.step,
        data: input.data,
      })
      .returning();
    if (!row) throw new Error('intake draft insert failed');
    await markSaved?.(tx);
    return ok(toDraft(row));
  });
};

/** The autosave: replaces `step` and `data`, last write wins, and restarts the 30 days. */
export const updateIntakeDraft = async (
  db: Db,
  owner: DraftOwner,
  draftId: string,
  input: IntakeDraftInput,
): Promise<Result<IntakeDraft, IntakeDraftError>> => {
  if (tooLarge(input.data)) return err({ code: 'DRAFT_TOO_LARGE' });
  const [row] = await db
    .update(t)
    .set({ step: input.step, data: input.data })
    .where(and(eq(t.id, draftId), liveFor(owner, DateTime.utc())))
    .returning();
  return row === undefined ? err({ code: 'NOT_FOUND' }) : ok(toDraft(row));
};

/**
 * Discards a live draft of the coach's; false when there was none to discard. Onboarding calls it
 * first inside its transaction and refuses the create on false, so one draft makes one client.
 */
export const discardIntakeDraft = async (
  db: DbOrTx,
  owner: DraftOwner,
  draftId: string,
): Promise<boolean> => {
  const deleted = await db
    .delete(t)
    .where(and(eq(t.id, draftId), liveFor(owner, DateTime.utc())))
    .returning({ id: t.id });
  return deleted.length > 0;
};

/** Nightly: deletes every draft whose 30 days have run out. Reads already hide them. */
export const deleteExpiredIntakeDrafts = async (
  db: Db,
  now: DateTime = DateTime.utc(),
): Promise<void> => {
  await db.delete(t).where(lte(t.updatedAt, iso(now.minus({ days: INTAKE_DRAFT_TTL_DAYS }))));
};
