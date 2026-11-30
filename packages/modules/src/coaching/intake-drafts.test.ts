import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { DateTime } from 'luxon';
import { beforeAll, describe, expect, it } from 'vitest';
import { iso, schema as s, seed, type Db, type SeedResult } from '@gymos/db';
import {
  createIntakeDraft,
  deleteExpiredIntakeDrafts,
  discardIntakeDraft,
  getIntakeDraft,
  INTAKE_DRAFT_MAX_BYTES,
  listIntakeDrafts,
  updateIntakeDraft,
} from './intake-drafts';

let pg: PGlite;
let db: Db;
let seeded: SeedResult;
let otherCoachId = '';

const mine = () => ({ coachId: seeded.coachId, outletId: seeded.outletId });

const create = async (name: string, coachId = seeded.coachId) => {
  const result = await createIntakeDraft(
    db,
    { coachId, outletId: seeded.outletId },
    { step: 2, data: { client: { name } } },
  );
  if (!result.ok) throw new Error(result.error.code);
  return result.value;
};

/** Moves a draft's last save into the past. */
const savedAgo = (draftId: string, ago: { days: number; minutes?: number }) =>
  db
    .update(s.intakeDrafts)
    .set({ updatedAt: iso(DateTime.utc().minus(ago)) })
    .where(eq(s.intakeDrafts.id, draftId));

const stored = async (draftId: string) =>
  (await db.select().from(s.intakeDrafts).where(eq(s.intakeDrafts.id, draftId)))[0];

beforeAll(async () => {
  pg = new PGlite();
  const pglite = drizzle(pg, { schema: s });
  await migrate(pglite, {
    migrationsFolder: path.resolve(import.meta.dirname, '../../../db/migrations'),
  });
  db = pglite as unknown as Db;
  seeded = await seed(db, { coachPasswordHash: 'test-hash' });
  const [user] = await db
    .insert(s.users)
    .values({ email: 'other-coach@pilot.local', name: 'Other Coach', locale: 'en' })
    .returning();
  if (!user) throw new Error('user insert failed');
  const [coach] = await db.insert(s.coaches).values({ userId: user.id }).returning();
  if (!coach) throw new Error('coach insert failed');
  otherCoachId = coach.id;
});

describe('intake drafts after the real migrations', () => {
  it('creates, reads, lists, autosaves and discards a draft', async () => {
    const draft = await create('  Sara  ');
    expect(draft).toMatchObject({
      clientName: 'Sara',
      step: 2,
      data: { client: { name: '  Sara  ' } },
    });
    expect(
      DateTime.fromISO(draft.expiresAt).diff(DateTime.fromISO(draft.updatedAt), 'days').days,
    ).toBe(30);

    expect(await getIntakeDraft(db, seeded.coachId, draft.id)).toEqual(draft);
    expect((await listIntakeDrafts(db, seeded.coachId)).map((d) => d.id)).toContain(draft.id);

    const saved = await updateIntakeDraft(db, seeded.coachId, draft.id, {
      step: 3,
      data: { client: { name: '' }, goal: { preset: 'LOSE' } },
    });
    expect(saved).toMatchObject({ ok: true, value: { step: 3, clientName: null } });
    expect((await getIntakeDraft(db, seeded.coachId, draft.id))?.data).toEqual({
      client: { name: '' },
      goal: { preset: 'LOSE' },
    });

    expect(await discardIntakeDraft(db, seeded.coachId, draft.id)).toBe(true);
    expect(await stored(draft.id)).toBeUndefined();
    expect(await discardIntakeDraft(db, seeded.coachId, draft.id)).toBe(false);
  });

  it('has the index the list query reads by', async () => {
    const { rows } = await pg.query<{ indexdef: string }>(
      `select indexdef from pg_indexes where indexname = 'intake_drafts_coach_updated_idx'`,
    );
    expect(rows.map((r) => r.indexdef)).toEqual([
      'CREATE INDEX intake_drafts_coach_updated_idx ON public.intake_drafts USING btree (coach_id, updated_at)',
    ]);
  });

  it('lists the newest save first', async () => {
    const older = await create('Older');
    const newer = await create('Newer');
    await savedAgo(older.id, { days: 2 });
    const ids = (await listIntakeDrafts(db, seeded.coachId)).map((d) => d.id);
    expect(ids.indexOf(newer.id)).toBeLessThan(ids.indexOf(older.id));
  });

  it('gives a blank name as null, in the list and in a read alike', async () => {
    const draft = await create('\t\n ');
    expect(draft.clientName).toBeNull();
    const listed = (await listIntakeDrafts(db, seeded.coachId)).find((d) => d.id === draft.id);
    expect(listed?.clientName).toBeNull();
  });

  it('refuses data over 32 KB and stores nothing', async () => {
    const before = (await listIntakeDrafts(db, seeded.coachId)).length;
    const big = { client: { name: 'x'.repeat(INTAKE_DRAFT_MAX_BYTES) } };
    expect(await createIntakeDraft(db, mine(), { step: 1, data: big })).toEqual({
      ok: false,
      error: { code: 'DRAFT_TOO_LARGE' },
    });
    expect((await listIntakeDrafts(db, seeded.coachId)).length).toBe(before);
    const draft = await create('Small');
    expect(await updateIntakeDraft(db, seeded.coachId, draft.id, { step: 1, data: big })).toEqual({
      ok: false,
      error: { code: 'DRAFT_TOO_LARGE' },
    });
  });
});

describe("another coach's draft", () => {
  it('is left out of the list', async () => {
    const theirs = await create('Theirs in list', otherCoachId);
    expect((await listIntakeDrafts(db, seeded.coachId)).map((d) => d.id)).not.toContain(theirs.id);
    expect((await listIntakeDrafts(db, otherCoachId)).map((d) => d.id)).toEqual([theirs.id]);
  });

  it('reads as missing', async () => {
    const theirs = await create('Theirs to read', otherCoachId);
    expect(await getIntakeDraft(db, seeded.coachId, theirs.id)).toBeNull();
  });

  it('is not changed by an autosave', async () => {
    const theirs = await create('Theirs to save', otherCoachId);
    const result = await updateIntakeDraft(db, seeded.coachId, theirs.id, { step: 5, data: {} });
    expect(result).toEqual({ ok: false, error: { code: 'NOT_FOUND' } });
    expect(await stored(theirs.id)).toMatchObject({
      step: 2,
      data: { client: { name: 'Theirs to save' } },
    });
  });

  it('is not discarded', async () => {
    const theirs = await create('Theirs to discard', otherCoachId);
    expect(await discardIntakeDraft(db, seeded.coachId, theirs.id)).toBe(false);
    expect(await stored(theirs.id)).toBeDefined();
  });
});

describe('expiry: 30 days after the last save', () => {
  it('hides a draft saved 30 days and a minute ago from the list', async () => {
    const draft = await create('Expired in list');
    await savedAgo(draft.id, { days: 30, minutes: 1 });
    expect((await listIntakeDrafts(db, seeded.coachId)).map((d) => d.id)).not.toContain(draft.id);
  });

  it('hides it from a read', async () => {
    const draft = await create('Expired to read');
    await savedAgo(draft.id, { days: 30, minutes: 1 });
    expect(await getIntakeDraft(db, seeded.coachId, draft.id)).toBeNull();
  });

  it('refuses to autosave it', async () => {
    const draft = await create('Expired to save');
    await savedAgo(draft.id, { days: 30, minutes: 1 });
    expect(await updateIntakeDraft(db, seeded.coachId, draft.id, { step: 3, data: {} })).toEqual({
      ok: false,
      error: { code: 'NOT_FOUND' },
    });
  });

  it('refuses to discard it', async () => {
    const draft = await create('Expired to discard');
    await savedAgo(draft.id, { days: 30, minutes: 1 });
    expect(await discardIntakeDraft(db, seeded.coachId, draft.id)).toBe(false);
  });

  it('keeps a draft saved 29 days ago, and an autosave restarts its 30 days', async () => {
    const draft = await create('Recent');
    await savedAgo(draft.id, { days: 29 });
    expect((await listIntakeDrafts(db, seeded.coachId)).map((d) => d.id)).toContain(draft.id);
    expect(await getIntakeDraft(db, seeded.coachId, draft.id)).not.toBeNull();
    const saved = await updateIntakeDraft(db, seeded.coachId, draft.id, { step: 4, data: {} });
    if (!saved.ok) throw new Error(saved.error.code);
    expect(DateTime.fromISO(saved.value.updatedAt) > DateTime.utc().minus({ minutes: 1 })).toBe(
      true,
    );
  });

  it('the cleanup deletes the expired drafts and only them', async () => {
    const expired = await create('Cleanup expired', otherCoachId);
    const recent = await create('Cleanup recent');
    await savedAgo(expired.id, { days: 30, minutes: 1 });
    await savedAgo(recent.id, { days: 29 });
    await deleteExpiredIntakeDrafts(db);
    expect(await stored(expired.id)).toBeUndefined();
    expect(await stored(recent.id)).toBeDefined();
  });
});
