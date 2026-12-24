import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { schema as s, seed, type Db, type SeedResult } from '@gymos/db';
import { createClient } from './clients';
import { createGoal } from './goals';

const migrationsFolder = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../db/migrations',
);
const FRIDAY = 5;

let db: Db;
let seeded: SeedResult;

beforeAll(async () => {
  const pglite = drizzle(new PGlite(), { schema: s });
  await migrate(pglite, { migrationsFolder });
  db = pglite as unknown as Db;
  seeded = await seed(db);
  vi.useFakeTimers({ toFake: ['Date'] });
}, 60_000);

afterAll(() => {
  vi.useRealTimers();
});

describe('a new goal', () => {
  it.each([
    ['Asia/Karachi', '2026-12-24T20:30:00Z', '2026-12-25', '2027-01-01'],
    ['America/New_York', '2026-12-25T03:00:00Z', '2026-12-24', '2026-12-25'],
  ])(
    'starts and is first due by the day at the outlet: %s',
    async (timezone, now, startDate, scheduledFor) => {
      vi.setSystemTime(now);
      await db.update(s.outlets).set({ timezone }).where(eq(s.outlets.id, seeded.outletId));
      const principal = {
        userId: seeded.coachUserId,
        coachId: seeded.coachId,
        outletId: seeded.outletId,
      };
      const client = await createClient(db, principal, {
        name: timezone,
        sex: 'F',
        heightCm: 165,
        activityLevel: 1.55,
      });
      const goal = await createGoal(db, principal, client.id, {
        preset: 'LOSE',
        rate: 'STANDARD',
        startWeightKg: 70,
        targetWeightKg: 65,
        checkinWeekday: FRIDAY,
      });
      if (!goal.ok) throw new Error(goal.error.code);
      const checkIns = await db
        .select({ scheduledFor: s.checkIns.scheduledFor })
        .from(s.checkIns)
        .where(eq(s.checkIns.goalId, goal.value.id));

      expect(goal.value.startDate).toBe(startDate);
      expect(checkIns).toEqual([{ scheduledFor }]);
    },
  );
});
