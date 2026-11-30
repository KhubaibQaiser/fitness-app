import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { and, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema as s, seed, type Db } from '@gymos/db';
import { flagPlanForReview, restrictedAllergenCodes } from './dietary';

describe('restrictedAllergenCodes', () => {
  it('collects allergen codes from ALLERGY_SEVERE, ALLERGY_MILD, and INTOLERANCE rows', () => {
    const codes = restrictedAllergenCodes([
      { type: 'ALLERGY_SEVERE', code: 'allergen:peanut' },
      { type: 'ALLERGY_MILD', code: 'allergen:milk' },
      { type: 'INTOLERANCE', code: 'allergen:egg' },
    ]);
    expect(codes.sort()).toEqual(['egg', 'milk', 'peanut']);
  });

  it('ignores non-allergen-prefixed codes and other restriction types', () => {
    const codes = restrictedAllergenCodes([
      { type: 'RELIGIOUS', code: 'religious:halal' },
      { type: 'DISLIKE', code: 'dislike:some-food-id' },
      { type: 'ETHICAL', code: 'ethical:cruelty-free' },
      { type: 'MEDICAL', code: 'medical:low-sodium' },
    ]);
    expect(codes).toEqual([]);
  });

  it('never treats a PREFERRED row as an exclusion (ADR-0015 D6 audit requirement)', () => {
    // PREFERRED is the one non-exclusion restriction type — even one carrying
    // an `allergen:`-shaped code (which should never happen in practice, but
    // the filter must not accidentally treat it as a real allergen exclusion
    // just because the string happens to match the prefix check).
    const codes = restrictedAllergenCodes([{ type: 'PREFERRED', code: 'allergen:peanut' }]);
    expect(codes).toEqual([]);
  });
});

describe('flagPlanForReview', () => {
  let db: Db;
  let seeded: Awaited<ReturnType<typeof seed>>;

  beforeAll(async () => {
    const pglite = drizzle(new PGlite(), { schema: s });
    await migrate(pglite, {
      migrationsFolder: path.resolve(
        path.dirname(fileURLToPath(import.meta.url)),
        '../../../db/migrations',
      ),
    });
    db = pglite as unknown as Db;
    seeded = await seed(db, {});
  });

  const addPlan = async (version: number, status: 'PUBLISHED' | 'SUPERSEDED') => {
    const [plan] = await db
      .insert(s.mealPlans)
      .values({
        clientId: seeded.demoClientId,
        coachId: seeded.coachId,
        outletId: seeded.outletId,
        version,
        status,
        targets: { kcal: 2000, proteinG: 150, fatG: 70, carbsG: 200, fiberG: 30 },
      })
      .returning();
    if (!plan) throw new Error('plan insert failed');
    return plan.id;
  };
  const statusOf = async (planId: string) =>
    (
      await db
        .select({ status: s.mealPlans.status })
        .from(s.mealPlans)
        .where(eq(s.mealPlans.id, planId))
    )[0]?.status;
  const alertsFor = async (planId: string) =>
    (
      await db
        .select({ payload: s.notifications.payload, priority: s.notifications.priority })
        .from(s.notifications)
        .where(
          and(
            eq(s.notifications.recipientUserId, seeded.coachUserId),
            eq(s.notifications.type, 'PLAN_NEEDS_REVIEW'),
          ),
        )
    ).filter((n) => n.payload.planId === planId);
  const flag = (planId: string) =>
    flagPlanForReview(db, {
      planId,
      clientId: seeded.demoClientId,
      recipientUserId: seeded.coachUserId,
      violation: { code: 'RESTRICTED_FOOD_PRESENT', foodId: 'f', allergen: 'egg' },
    });

  it('leaves a plan that is no longer PUBLISHED as it is, and raises nothing', async () => {
    // Read as PUBLISHED by the re-validation, then superseded by a newer publish before its update.
    const planId = await addPlan(1, 'SUPERSEDED');
    expect(await flag(planId)).toBe(false);
    expect(await statusOf(planId)).toBe('SUPERSEDED');
    expect(await alertsFor(planId)).toEqual([]);
  });

  it('moves a PUBLISHED plan to NEEDS_REVIEW and raises one HIGH notification', async () => {
    const planId = await addPlan(2, 'PUBLISHED');
    expect(await flag(planId)).toBe(true);
    expect(await statusOf(planId)).toBe('NEEDS_REVIEW');
    expect(await alertsFor(planId)).toEqual([
      expect.objectContaining({ priority: 'HIGH' }) as unknown,
    ]);
  });
});
