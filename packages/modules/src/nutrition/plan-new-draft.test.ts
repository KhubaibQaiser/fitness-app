import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { and, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { MEAL_TEMPLATES, mealTargets, withinBand } from '@gymos/core/nutrition';
import { schema as s, seed, type Db } from '@gymos/db';
import { listPlanResults } from '../coaching/plan-results';
import { tenantManifestSchema } from '../tenancy';
import { queryGenerationKpis } from './ai-kpis';
import { putProfile } from './dietary';
import { startNewDraft } from './plan-new-draft';
import { addSnack } from './plan-snacks';
import {
  generatePlan,
  getPlanWithItems,
  listPlans,
  patchPlan,
  planDriftReport,
  publishPlan,
  replaceMeals,
} from './plans';

const manifest = tenantManifestSchema.parse(
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '../../../../infra/tenants/pilot.json'), 'utf8'),
  ),
);
const ai = { mode: 'fallback' as const, verbosity: 'terse' as const };
let db: Db;
let seeded: Awaited<ReturnType<typeof seed>>;

beforeAll(async () => {
  const pglite = drizzle(new PGlite(), { schema: s });
  await migrate(pglite, {
    migrationsFolder: path.resolve(import.meta.dirname, '../../../db/migrations'),
  });
  db = pglite as unknown as Db;
  seeded = await seed(db, {});
});

const principal = () => ({
  userId: seeded.coachUserId,
  coachId: seeded.coachId,
  outletId: seeded.outletId,
});

const okOf = <T>(result: { ok: true; value: T } | { ok: false; error: unknown }): T => {
  if (!result.ok) throw new Error(JSON.stringify(result.error));
  return result.value;
};

const read = async (planId: string) => {
  const plan = await getPlanWithItems(db, planId);
  if (!plan) throw new Error('plan missing');
  return plan;
};
type Plan = Awaited<ReturnType<typeof read>>;

const generate = async (clientId: string, mealCount: 3 | 4 | 5 = 4) =>
  read(
    okOf(
      await generatePlan(db, principal(), manifest, clientId, {
        kind: 'INITIAL',
        mealCount,
        title: 'Autumn plan',
        ai,
        override: { reason: 'Cleared by a doctor' },
      }),
    ).plan.id,
  );

const publish = async (planId: string) => {
  okOf(
    await publishPlan(
      db,
      principal(),
      planId,
      { reviewed: true, acknowledgeDrift: true },
      manifest.aiConfig,
    ),
  );
  return read(planId);
};

const newDraft = async (
  mealCount: 3 | 4 | 5 = 4,
  client: Partial<typeof s.clients.$inferInsert> = {},
): Promise<Plan> => {
  const [row] = await db
    .insert(s.clients)
    .values({
      outletId: seeded.outletId,
      name: 'New draft',
      sex: 'M',
      dob: '1990-01-01',
      heightCm: 178,
      activityLevel: 1.55,
      ...client,
    })
    .returning();
  if (!row) throw new Error('client insert failed');
  await db.insert(s.clientGoals).values({
    clientId: row.id,
    outletId: seeded.outletId,
    preset: 'MAINTAIN',
    rate: 'STANDARD',
    startDate: '2026-10-01',
    startWeightKg: 80,
    expectedWeeklyDeltaKg: 0,
  });
  return generate(row.id, mealCount);
};
const livePlan = async (...args: Parameters<typeof newDraft>) =>
  publish((await newDraft(...args)).plan.id);

const weighIn = (clientId: string, startWeightKg: number) =>
  db.update(s.clientGoals).set({ startWeightKg }).where(eq(s.clientGoals.clientId, clientId));

const start = (
  planId: string,
  options: Parameters<typeof startNewDraft>[4] = {},
  tenant = manifest,
) => startNewDraft(db, principal(), tenant, planId, options);

const mealsOf = ({ items }: Pick<Plan, 'items'>) =>
  items.map(({ day, mealIndex, mealSlot, mealName, foodId, prepNotes, position }) => ({
    day,
    mealIndex,
    mealSlot,
    mealName,
    foodId,
    prepNotes,
    position,
  }));
const amountsOf = ({ items }: Pick<Plan, 'items'>, mealIndex?: number, option?: number) =>
  items
    .filter(
      (i) =>
        (mealIndex === undefined || i.mealIndex === mealIndex) &&
        (option === undefined || i.day === option),
    )
    .map(({ foodId, portionGrams, macros, macrosSource }) => ({
      foodId,
      portionGrams,
      macros,
      macrosSource,
    }));
const fits = (
  plan: Pick<Plan, 'items'>,
  targets: Plan['plan']['targets'],
  i: number,
  o: number,
) => {
  const goal = mealTargets(MEAL_TEMPLATES[4], targets)[i];
  if (goal === undefined) throw new Error('no such meal');
  const total = { kcal: 0, proteinG: 0, fatG: 0, carbsG: 0 };
  for (const { macros } of amountsOf(plan, i, o)) {
    total.kcal += macros.kcal;
    total.proteinG += macros.proteinG;
    total.fatG += macros.fatG;
    total.carbsG += macros.carbsG;
  }
  return withinBand(total, goal, manifest.aiConfig);
};
const versions = async (clientId: string) =>
  (await listPlans(db, clientId)).map(({ version, status }) => [version, status]);

describe('startNewDraft', () => {
  it("copies the live plan's meals when the targets are the same", async () => {
    const live = await livePlan(5);
    const draft = okOf(await start(live.plan.id));
    expect(draft.plan).toMatchObject({
      clientId: live.plan.clientId,
      version: 2,
      status: 'DRAFT',
      title: 'Autumn plan',
      mealCount: 5,
      targets: live.plan.targets,
      publishedAt: null,
      checkIn: null,
      startedFrom: { id: live.plan.id, version: 1 },
    });
    expect(live.plan.startedFrom).toBeNull();
    expect(mealsOf(draft)).toEqual(mealsOf(live));
    expect(amountsOf(draft)).toEqual(amountsOf(live));
    expect(draft.notResized).toEqual([]);
    expect(await read(draft.plan.id)).toEqual({
      plan: draft.plan,
      items: draft.items,
      meals: draft.meals,
    });
    expect(await read(live.plan.id)).toEqual(live);
  });

  it("resizes the same foods to today's targets and leaves the live plan as it is", async () => {
    const live = await livePlan();
    await weighIn(live.plan.clientId, 95);
    const draft = okOf(await start(live.plan.id));
    expect(draft.plan.targets.kcal).toBeGreaterThan(live.plan.targets.kcal);
    expect(mealsOf(draft)).toEqual(mealsOf(live));
    expect(amountsOf(draft)).not.toEqual(amountsOf(live));
    for (const { mealIndex, option } of (await planDriftReport(db, draft, manifest.aiConfig))
      .options) {
      const kept =
        fits(live, draft.plan.targets, mealIndex, option) ||
        draft.notResized.some((o) => o.mealIndex === mealIndex && o.option === option);
      if (kept) {
        expect(amountsOf(draft, mealIndex, option)).toEqual(amountsOf(live, mealIndex, option));
      } else {
        expect(amountsOf(draft, mealIndex, option)).not.toEqual(amountsOf(live, mealIndex, option));
      }
    }
    expect(await read(live.plan.id)).toEqual(live);
  });

  it('keeps and names every option when no amounts reach the targets', async () => {
    const live = await livePlan();
    const tenant = {
      ...manifest,
      aiConfig: { ...manifest.aiConfig, kcalTolerancePct: 0.0001, macroTolerancePct: 0.0001 },
    };
    await weighIn(live.plan.clientId, 95);
    const draft = okOf(await start(live.plan.id, {}, tenant));
    expect(draft.notResized.length).toBeGreaterThan(0);
    for (const { mealIndex, option } of draft.notResized) {
      expect(amountsOf(draft, mealIndex, option)).toEqual(amountsOf(live, mealIndex, option));
    }
  });

  it('keeps typed macros and names their option when it no longer fits', async () => {
    const made = await newDraft();
    const [item] = made.items;
    if (!item) throw new Error('no item');
    const macros = { kcal: 111, proteinG: 11, fatG: 3, carbsG: 9 };
    okOf(
      await patchPlan(db, principal(), made.plan.id, [
        { op: 'override-macros', itemId: item.id, macros },
      ]),
    );
    const live = await publish(made.plan.id);
    await weighIn(live.plan.clientId, 95);
    const draft = okOf(await start(live.plan.id));
    const same = [item.mealIndex, item.day] as const;
    expect(amountsOf(draft, ...same)).toEqual(amountsOf(live, ...same));
    expect(amountsOf(draft, ...same)).toContainEqual({
      foodId: item.foodId,
      portionGrams: item.portionGrams,
      macros,
      macrosSource: 'coach_override',
    });
    expect(draft.notResized).toContainEqual({ mealIndex: item.mealIndex, option: item.day });
  });

  it('copies a food the client may no longer eat, marks it, and refuses to publish it', async () => {
    const live = await livePlan();
    const [item] = live.items;
    if (!item) throw new Error('no item');
    okOf(
      await putProfile(db, principal(), live.plan.clientId, [
        { type: 'ALLERGY_SEVERE', code: 'allergen:sesame' },
      ]),
    );
    const [food] = await db.select().from(s.foods).where(eq(s.foods.id, item.foodId));
    if (!food) throw new Error('no food');
    const { id: _id, ...copy } = food;
    const [sesame] = await db
      .insert(s.foods)
      .values({ ...copy, name: 'Sesame food', allergenTags: ['sesame'] })
      .returning();
    if (!sesame) throw new Error('food insert failed');
    await db
      .update(s.mealPlanItems)
      .set({ foodId: sesame.id })
      .where(eq(s.mealPlanItems.id, item.id));

    const draft = okOf(await start(live.plan.id));
    const copied = draft.items.find((i) => i.foodId === sesame.id);
    expect(copied).toMatchObject({ day: item.day, mealIndex: item.mealIndex });
    const drift = await planDriftReport(db, draft, manifest.aiConfig);
    expect(drift.allergens).toMatchObject({
      solvedWith: null,
      conflicts: [{ itemId: copied?.id, allergen: 'sesame' }],
    });
    expect(
      await publishPlan(
        db,
        principal(),
        draft.plan.id,
        { reviewed: true, acknowledgeDrift: true },
        manifest.aiConfig,
      ),
    ).toMatchObject({ ok: false, error: { code: 'ALLERGEN_CONFLICT' } });
  });

  it("copies the number of meals that a snack change stored, and 'New meals' keeps it", async () => {
    const made = await newDraft(3);
    okOf(
      await addSnack(db, principal(), manifest, made.plan.id, {
        ai,
        mealCount: 3,
        shown: made.items,
      }),
    );
    const live = await publish(made.plan.id);
    const draft = okOf(await start(live.plan.id));
    expect(draft.plan.mealCount).toBe(4);
    expect(draft.meals.map((m) => m.mealSlot)).toEqual(live.meals.map((m) => m.mealSlot));
    const [row] = await db
      .select({ mealCount: s.mealPlans.mealCount })
      .from(s.mealPlans)
      .where(eq(s.mealPlans.id, draft.plan.id));
    expect(row?.mealCount).toBe(4);

    const replaced = okOf(
      await replaceMeals(db, principal(), manifest, draft.plan.id, {
        ai,
        expectedGenerationId: draft.plan.generationId,
      }),
    );
    expect(replaced.plan).toMatchObject({ mealCount: 4, startedFrom: null });
  });

  it('does not count in the monthly limit, and works at the limit', async () => {
    const live = await livePlan();
    const used = async () => {
      const result = await generatePlan(
        db,
        principal(),
        { ...manifest, aiConfig: { ...manifest.aiConfig, monthlyGenerationQuota: 0 } },
        live.plan.clientId,
        { kind: 'ADJUSTMENT', ai },
      );
      if (result.ok || result.error.code !== 'QUOTA_EXCEEDED') throw new Error('expected a limit');
      return result.error.used;
    };
    const before = await used();
    const kpis = await queryGenerationKpis(db);
    const atLimit = {
      ...manifest,
      aiConfig: { ...manifest.aiConfig, monthlyGenerationQuota: before },
    };
    const draft = okOf(await start(live.plan.id, {}, atLimit));
    expect(await used()).toBe(before);
    expect(await queryGenerationKpis(db)).toEqual(kpis);

    okOf(
      await replaceMeals(db, principal(), manifest, draft.plan.id, {
        ai,
        expectedGenerationId: draft.plan.generationId,
      }),
    );
    expect(await used()).toBe(before + 1);
  });

  it('answers the open draft instead of making a second one', async () => {
    const live = await livePlan();
    const open = await generate(live.plan.clientId);
    expect(await start(live.plan.id)).toEqual({
      ok: false,
      error: { code: 'DRAFT_EXISTS', planId: open.plan.id },
    });
    expect(await read(open.plan.id)).toEqual(open);
    expect(await versions(live.plan.clientId)).toEqual([
      [2, 'DRAFT'],
      [1, 'PUBLISHED'],
    ]);
  });

  it('fills an empty draft in place', async () => {
    const live = await livePlan(3);
    const open = await generate(live.plan.clientId, 5);
    await db.delete(s.mealPlanItems).where(eq(s.mealPlanItems.planId, open.plan.id));
    const draft = okOf(await start(live.plan.id));
    expect(draft.plan).toMatchObject({
      id: open.plan.id,
      version: 2,
      mealCount: 3,
      startedFrom: { id: live.plan.id, version: 1 },
    });
    expect(mealsOf(draft)).toEqual(mealsOf(live));
    const refilled = await (async () => {
      await db.delete(s.mealPlanItems).where(eq(s.mealPlanItems.planId, open.plan.id));
      return generate(live.plan.clientId, 5);
    })();
    expect(refilled.plan).toMatchObject({ id: open.plan.id, mealCount: 5, startedFrom: null });
  });

  it('makes one draft for two requests at once', async () => {
    const live = await livePlan();
    const answers = await Promise.all([start(live.plan.id), start(live.plan.id)]);
    const [made] = answers.flatMap((a) => (a.ok ? [a.value] : []));
    expect(answers).toContainEqual({
      ok: false,
      error: { code: 'DRAFT_EXISTS', planId: made?.plan.id },
    });
    expect(await versions(live.plan.clientId)).toEqual([
      [2, 'DRAFT'],
      [1, 'PUBLISHED'],
    ]);
  });

  it('asks for a reason when the client needs one, and keeps it', async () => {
    const live = await livePlan(4, { sex: 'F', medicalFlags: { pregnant: true } });
    expect(await start(live.plan.id)).toEqual({
      ok: false,
      error: { code: 'BLOCKED_REQUIRES_OVERRIDE', reasons: ['PREGNANCY'] },
    });
    expect(await versions(live.plan.clientId)).toEqual([[1, 'PUBLISHED']]);
    const ofStatus = (status: 'BLOCKED_REQUIRES_OVERRIDE' | 'SUCCEEDED') =>
      db
        .select({ planId: s.planGenerations.planId, override: s.planGenerations.override })
        .from(s.planGenerations)
        .where(
          and(
            eq(s.planGenerations.clientId, live.plan.clientId),
            eq(s.planGenerations.status, status),
          ),
        );
    expect(await ofStatus('BLOCKED_REQUIRES_OVERRIDE')).toHaveLength(1);

    const draft = okOf(await start(live.plan.id, { override: { reason: 'Seen by her doctor' } }));
    expect((await ofStatus('SUCCEEDED')).find((g) => g.planId === draft.plan.id)).toMatchObject({
      override: { byUserId: seeded.coachUserId, reason: 'Seen by her doctor' },
    });
  });

  it('refuses a plan that is not live, and one that does not exist', async () => {
    const { plan } = await newDraft();
    expect(await start(plan.id)).toEqual({
      ok: false,
      error: { code: 'PLAN_NOT_LIVE', status: 'DRAFT' },
    });
    expect(await start(crypto.randomUUID())).toEqual({
      ok: false,
      error: { code: 'PLAN_NOT_FOUND' },
    });
  });

  it('refuses without a goal, a full profile or a known number of meals', async () => {
    const live = await livePlan();
    const { clientId } = live.plan;
    const refused = async (code: string) => {
      expect(await start(live.plan.id)).toMatchObject({ ok: false, error: { code } });
      expect(await versions(clientId)).toEqual([[1, 'PUBLISHED']]);
    };
    await db.update(s.clients).set({ heightCm: null }).where(eq(s.clients.id, clientId));
    await refused('CLIENT_PROFILE_INCOMPLETE');
    await db.delete(s.clientGoals).where(eq(s.clientGoals.clientId, clientId));
    await refused('NO_ACTIVE_GOAL');
    await db
      .update(s.mealPlans)
      .set({ generationId: null })
      .where(eq(s.mealPlans.id, live.plan.id));
    await refused('MEAL_COUNT_UNKNOWN');
  });

  it.each([
    [
      'the food rules changed',
      'FOOD_RULES_CHANGED',
      (live: Plan) => putProfile(db, principal(), live.plan.clientId, []),
    ],
    [
      'another version went live',
      'PLAN_NOT_LIVE',
      async (live: Plan) => {
        await publish((await generate(live.plan.clientId)).plan.id);
      },
    ],
  ])('refuses when %s meanwhile', async (_what, code, change) => {
    const live = await livePlan();
    const original = db.transaction.bind(db);
    const spy = vi.spyOn(db, 'transaction').mockImplementationOnce(async (run, config) => {
      spy.mockRestore();
      await change(live);
      return original(run, config);
    });
    expect(await start(live.plan.id)).toMatchObject({ ok: false, error: { code } });
    expect((await versions(live.plan.clientId)).every(([, status]) => status !== 'DRAFT')).toBe(
      true,
    );
  });

  it('gives the plan results the goal it was made for', async () => {
    const live = await livePlan();
    const draft = okOf(await start(live.plan.id));
    await publish(draft.plan.id);
    const results = await listPlanResults(db, live.plan.clientId, manifest);
    expect(results?.find((r) => r.planId === draft.plan.id)?.goal).toMatchObject({
      preset: 'MAINTAIN',
      rate: 'STANDARD',
    });
  });
});
