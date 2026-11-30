import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema as s, seed, type Db } from '@gymos/db';
import { planDrift, publishPlan } from './plans';

const migrationsFolder = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../db/migrations',
);

let db: Db;
let seeded: Awaited<ReturnType<typeof seed>>;

beforeAll(async () => {
  const pglite = drizzle(new PGlite(), { schema: s });
  await migrate(pglite, { migrationsFolder });
  db = pglite as unknown as Db;
  seeded = await seed(db, {});
});

describe('publishPlan', () => {
  it('refuses a NEEDS_REVIEW plan with no items and leaves its status (B2)', async () => {
    const [plan] = await db
      .insert(s.mealPlans)
      .values({
        clientId: seeded.demoClientId,
        coachId: seeded.coachId,
        outletId: seeded.outletId,
        version: 1,
        status: 'NEEDS_REVIEW',
        targets: { kcal: 2000, proteinG: 150, fatG: 70, carbsG: 200, fiberG: 30 },
      })
      .returning();
    if (!plan) throw new Error('plan insert failed');

    const result = await publishPlan(
      db,
      { userId: seeded.coachUserId, coachId: seeded.coachId },
      plan.id,
      { reviewed: true, acknowledgeDrift: true },
      { kcalTolerancePct: 5, macroTolerancePct: 10 },
    );

    expect(result).toEqual({ ok: false, error: { code: 'PLAN_EMPTY' } });
    const [after] = await db
      .select({ status: s.mealPlans.status })
      .from(s.mealPlans)
      .where(eq(s.mealPlans.id, plan.id));
    expect(after?.status).toBe('NEEDS_REVIEW');
  });
});

describe('planDrift', () => {
  const targets = { kcal: 2000, proteinG: 150, fatG: 0, carbsG: 200, fiberG: 30 };
  const day = (n: number, macros: Partial<s.ItemMacros> = {}) => ({
    day: n,
    macros: { kcal: 2000, proteinG: 150, fatG: 55, carbsG: 200, ...macros },
  });

  it('bands on each targeted macro, skips an untargeted one, and fails a day with no items', () => {
    const drift = planDrift(
      targets,
      // Day 2 is on kcal but 20% over on protein; fat has no target, so its 55 g never counts.
      [day(1), day(2, { proteinG: 180 }), day(3), day(4), day(5), day(6), day(7, { kcal: 2090 })],
      { kcalTolerancePct: 5, macroTolerancePct: 10 },
    );
    expect(drift.days.map((d) => d.inBand)).toEqual([true, false, true, true, true, true, true]);
    expect(drift.daysInBand).toBe(6);

    const week = planDrift(targets, [day(1), day(1, { kcal: 0 })], {
      kcalTolerancePct: 5,
      macroTolerancePct: 10,
    });
    expect(week.days).toHaveLength(7);
    expect(week.days[0]).toMatchObject({ kcal: 2000, proteinG: 300, empty: false, inBand: false });
    expect(week.days.slice(1).every((d) => d.empty && !d.inBand)).toBe(true);
  });
});
