import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { DateTime } from 'luxon';
import { beforeAll, describe, expect, it } from 'vitest';
import { iso, schema as s, seed, type Db, type SeedResult } from '@gymos/db';
import { runNightly } from './nightly';

let db: Db;
let seeded: SeedResult;

const snapshot = async () => ({
  checkIns: (await db.select().from(s.checkIns)).map((r) => `${r.id}:${r.status}`).sort(),
  notifications: (await db.select().from(s.notifications)).map((r) => r.id).sort(),
  // `since` is rewritten on every run by refreshAttention (existing behaviour, flagged in the PR).
  attention: (await db.select().from(s.clientAttention)).map(
    (r) =>
      `${r.clientId}:${r.score}:${JSON.stringify(r.reasons.map((x) => ({ ...x, since: '' })))}`,
  ),
});

beforeAll(async () => {
  const pglite = drizzle(new PGlite(), { schema: s });
  await migrate(pglite, {
    migrationsFolder: path.resolve(import.meta.dirname, '../../../db/migrations'),
  });
  db = pglite as unknown as Db;
  seeded = await seed(db, { coachPasswordHash: 'test-hash' });
  // Make the DUE check-in long overdue so the +3 day escalation fires.
  await db
    .update(s.checkIns)
    .set({ scheduledFor: '2020-01-01' })
    .where(eq(s.checkIns.status, 'DUE'));
});

describe('runNightly', () => {
  it('is idempotent: a second run changes no check-ins, notifications or attention rows', async () => {
    const first = await runNightly(db, 'Asia/Karachi');
    expect(first.every((r) => r.ok)).toBe(true);
    const afterFirst = await snapshot();
    expect(afterFirst.notifications.length).toBeGreaterThan(0); // escalation fired once

    const second = await runNightly(db, 'Asia/Karachi');
    expect(second.every((r) => r.ok)).toBe(true);
    expect(await snapshot()).toEqual(afterFirst);
  });

  it('keeps running later jobs when one fails', async () => {
    const broken = new Proxy(db, {
      get: (target, prop, receiver): unknown =>
        prop === 'select'
          ? () => {
              throw new Error('db down');
            }
          : Reflect.get(target, prop, receiver),
    });
    const results = await runNightly(broken, 'Asia/Karachi');
    expect(results.map((r) => r.job)).toEqual([
      'checkins-roll',
      'attention-refresh',
      'ranking-refresh',
      'cleanup',
      'intake-drafts-cleanup',
    ]);
    expect(results.find((r) => !r.ok)?.error).toEqual(new Error('db down'));
  });

  it('deletes intake drafts last saved over 30 days ago and keeps the rest', async () => {
    const draft = async (ago: { days: number; minutes?: number }) => {
      const [row] = await db
        .insert(s.intakeDrafts)
        .values({
          coachId: seeded.coachId,
          outletId: seeded.outletId,
          step: 2,
          data: {},
          updatedAt: iso(DateTime.utc().minus(ago)),
        })
        .returning();
      if (!row) throw new Error('draft insert failed');
      return row.id;
    };
    const expired = await draft({ days: 30, minutes: 1 });
    const recent = await draft({ days: 29 });
    const results = await runNightly(db, 'Asia/Karachi');
    expect(results.find((r) => r.job === 'intake-drafts-cleanup')).toEqual({
      job: 'intake-drafts-cleanup',
      ok: true,
    });
    const left = (await db.select({ id: s.intakeDrafts.id }).from(s.intakeDrafts)).map((r) => r.id);
    expect(left).toContain(recent);
    expect(left).not.toContain(expired);
  });
});
