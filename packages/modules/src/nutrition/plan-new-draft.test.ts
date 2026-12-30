import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import {
  computeTargets,
  KCAL_PER_KG,
  MEAL_TEMPLATES,
  mealTargets,
  retargetMacros,
  safeKcalBand,
  withinBand,
} from '@gymos/core/nutrition';
import { schema as s, seed, type Db } from '@gymos/db';
import { createGoal, saveActiveGoal, type SaveActiveGoalInput } from '../coaching/goals';
import { listPlanResults } from '../coaching/plan-results';
import { tenantManifestSchema } from '../tenancy';
import { queryEditSignals, queryGenerationKpis } from './ai-kpis';
import { putProfile } from './dietary';
import { startNewDraft } from './plan-new-draft';
import { gramsMacros } from './plan-ops';
import { addSnack } from './plan-snacks';
import {
  discardPlan,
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
const statements: string[] = [];
let seeded: Awaited<ReturnType<typeof seed>>;

beforeAll(async () => {
  const pglite = drizzle(new PGlite(), {
    schema: s,
    logger: { logQuery: (query) => void statements.push(query) },
  });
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

const applyToDraft = async (clientId: string, targets: Plan['plan']['targets']) => {
  const [goal] = await db
    .select({ id: s.clientGoals.id })
    .from(s.clientGoals)
    .where(and(eq(s.clientGoals.clientId, clientId), eq(s.clientGoals.status, 'ACTIVE')));
  if (!goal) throw new Error('no goal');
  const [checkIn] = await db
    .insert(s.checkIns)
    .values({
      clientId,
      outletId: seeded.outletId,
      goalId: goal.id,
      scheduledFor: '2026-10-08',
      status: 'COMPLETED',
    })
    .returning({ id: s.checkIns.id });
  if (!checkIn) throw new Error('check-in insert failed');
  const made = okOf(
    await generatePlan(db, principal(), manifest, clientId, {
      kind: 'ADJUSTMENT',
      targetsOverride: targets,
      checkInId: checkIn.id,
      ai,
    }),
  );
  return read(made.plan.id);
};
const applyCheckIn = async (...args: Parameters<typeof applyToDraft>) =>
  publish((await applyToDraft(...args)).plan.id);
const checkInOf = async ({ plan }: Plan) => {
  const [checkIn] = await db
    .select({ id: s.checkIns.id })
    .from(s.checkIns)
    .where(eq(s.checkIns.clientId, plan.clientId));
  if (!checkIn) throw new Error('no check-in');
  return checkIn;
};
const less = (targets: Plan['plan']['targets'], kcal: number) => ({
  ...targets,
  kcal: targets.kcal - kcal,
  carbsG: targets.carbsG - kcal / 4,
});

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
    const { plan } = await livePlan();
    const smallLunch = { mealIndex: 1, option: 1 };
    await db
      .delete(s.mealPlanItems)
      .where(
        and(
          eq(s.mealPlanItems.planId, plan.id),
          eq(s.mealPlanItems.mealIndex, 1),
          eq(s.mealPlanItems.day, 1),
        ),
      );
    const foods = await db
      .select()
      .from(s.foods)
      .where(inArray(s.foods.name, ['Chicken breast (skinless, cooked)', 'White rice (cooked)']));
    expect(foods).toHaveLength(2);
    await db.insert(s.mealPlanItems).values(
      foods.map(({ id: foodId, per100g }, position) => ({
        planId: plan.id,
        day: 1,
        mealIndex: 1,
        mealSlot: 'lunch' as const,
        mealName: 'Small lunch',
        foodId,
        portionGrams: 20,
        macros: gramsMacros(per100g, 20),
        position,
      })),
    );
    const live = await read(plan.id);
    await weighIn(plan.clientId, 95);
    const draft = okOf(await start(plan.id));
    expect(draft.plan.targets.kcal).toBeGreaterThan(plan.targets.kcal);
    expect(mealsOf(draft)).toEqual(mealsOf(live));
    expect(draft.notResized).not.toContainEqual(smallLunch);
    for (const { mealIndex, option, offPct } of (
      await planDriftReport(db, draft, manifest.aiConfig)
    ).options) {
      const kept =
        fits(live, draft.plan.targets, mealIndex, option) ||
        draft.notResized.some((o) => o.mealIndex === mealIndex && o.option === option);
      if (kept) {
        expect(amountsOf(draft, mealIndex, option)).toEqual(amountsOf(live, mealIndex, option));
      } else {
        expect(Math.abs(offPct ?? 100)).toBeLessThanOrEqual(
          Math.ceil(manifest.aiConfig.kcalTolerancePct),
        );
      }
    }
    for (const { portionGrams } of amountsOf(draft, 1, 1)) {
      expect(portionGrams).toBeGreaterThan(20);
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
    const macros = { kcal: 5000, proteinG: 11, fatG: 3, carbsG: 9 };
    okOf(
      await patchPlan(db, principal(), made.plan.id, [
        { op: 'override-macros', itemId: item.id, macros },
      ]),
    );
    const live = await publish(made.plan.id);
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

  it.each([
    ['Ramadan plan', 'Ramadan plan'],
    [null, 'Autumn plan'],
  ])('fills an empty draft named %s as %s', async (named, title) => {
    const live = await livePlan();
    const open = await generate(live.plan.clientId);
    await db.update(s.mealPlans).set({ title: named }).where(eq(s.mealPlans.id, open.plan.id));
    await db.delete(s.mealPlanItems).where(eq(s.mealPlanItems.planId, open.plan.id));
    expect(okOf(await start(live.plan.id)).plan).toMatchObject({ id: open.plan.id, title });
    const [entry] = await db
      .select({ before: s.auditLog.before, after: s.auditLog.after })
      .from(s.auditLog)
      .where(
        and(eq(s.auditLog.resourceId, open.plan.id), eq(s.auditLog.action, 'plan.start_draft')),
      );
    expect(entry).toMatchObject({ before: { title: named }, after: { title } });
  });

  it("takes the client's lock before it checks anything again", async () => {
    const live = await livePlan();
    const original = db.transaction.bind(db);
    const spy = vi.spyOn(db, 'transaction').mockImplementationOnce(async (run, config) => {
      spy.mockRestore();
      statements.length = 0;
      return original(run, config);
    });
    okOf(await start(live.plan.id));
    const lock = statements.findIndex((q) => /from "clients".*for no key update$/.test(q));
    const checks = ['"meal_plan_items"', '"client_dietary_profiles"'].map((table) =>
      statements.findIndex((q) => q.includes(table)),
    );
    expect(lock).toBeGreaterThanOrEqual(0);
    for (const check of checks) expect(check).toBeGreaterThan(lock);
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
    [
      'the live plan changed',
      'PLAN_CHANGED',
      (live: Plan) =>
        db.update(s.mealPlans).set({ title: 'Renamed' }).where(eq(s.mealPlans.id, live.plan.id)),
    ],
    [
      'the client needs a reason',
      'BLOCKED_REQUIRES_OVERRIDE',
      (live: Plan) =>
        db
          .update(s.clients)
          .set({ medicalFlags: { pregnant: true } })
          .where(eq(s.clients.id, live.plan.clientId)),
    ],
    [
      'the food rules need a reason',
      'BLOCKED_REQUIRES_OVERRIDE',
      (live: Plan) =>
        putProfile(db, principal(), live.plan.clientId, [
          { type: 'MEDICAL', code: 'allergen:sesame' },
        ]),
    ],
  ])('checks again before the draft is stored: %s', async (_what, code, change) => {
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

  it('does not count an untouched copy as published unchanged, but counts new meals in it', async () => {
    const made = await newDraft();
    const [item] = made.items;
    if (!item) throw new Error('no item');
    okOf(
      await patchPlan(db, principal(), made.plan.id, [
        { op: 'set-portion', itemId: item.id, portionGrams: item.portionGrams + 5 },
      ]),
    );
    const live = await publish(made.plan.id);
    const unchanged = async () => (await queryEditSignals(db)).publishUnchangedCount;
    const signalOf = async (planId: string) => {
      const [entry] = await db
        .select({ after: s.auditLog.after })
        .from(s.auditLog)
        .where(and(eq(s.auditLog.resourceId, planId), eq(s.auditLog.action, 'plan.publish')));
      return entry?.after?.publishSignal;
    };
    const before = await unchanged();
    const copy = await publish(okOf(await start(live.plan.id)).plan.id);
    expect(await unchanged()).toBe(before);
    expect(await signalOf(copy.plan.id)).toBe('COPY_UNCHANGED');

    const next = okOf(await start(copy.plan.id));
    okOf(
      await replaceMeals(db, principal(), manifest, next.plan.id, {
        ai,
        expectedGenerationId: next.plan.generationId,
      }),
    );
    await publish(next.plan.id);
    expect(await unchanged()).toBe(before + 1);
    expect(await signalOf(next.plan.id)).toBe('PUBLISH_UNCHANGED');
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

  describe('after a check-in changed the targets', () => {
    const checkedIn = async (...args: Parameters<typeof newDraft>) => {
      const { plan } = await livePlan(...args);
      return applyCheckIn(plan.clientId, less(plan.targets, 300));
    };
    const goal = {
      preset: 'GAIN' as const,
      rate: 'STANDARD' as const,
      startWeightKg: 80,
      targetWeightKg: 85,
    };

    it("keeps the check-in's targets", async () => {
      const live = await checkedIn();
      const draft = okOf(await start(live.plan.id));
      expect(draft.plan).toMatchObject({ targets: live.plan.targets, checkIn: null });
      expect(amountsOf(draft)).toEqual(amountsOf(live));
    });

    it('keeps them after a new weigh-in', async () => {
      const live = await checkedIn();
      await db.insert(s.vitals).values({
        clientId: live.plan.clientId,
        outletId: seeded.outletId,
        recordedBy: seeded.coachUserId,
        recordedAt: '2026-10-15T08:00:00Z',
        weightKg: 82,
      });
      expect(okOf(await start(live.plan.id)).plan.targets).toEqual(live.plan.targets);
    });

    it.each([
      ['made', (clientId: string) => createGoal(db, principal(), clientId, goal, manifest)],
      [
        'changed',
        (clientId: string) =>
          saveActiveGoal(db, principal(), clientId, { ...goal, activityLevel: 1.55 }, manifest),
      ],
    ])('uses a goal %s after it', async (_what, save) => {
      const live = await checkedIn();
      const { initialTargets } = okOf(await save(live.plan.clientId));
      expect(initialTargets?.kcal).toBeGreaterThan(live.plan.targets.kcal);
      const draft = okOf(await start(live.plan.id));
      expect(draft.plan.targets).toEqual(initialTargets);
      const next = okOf(await start((await publish(draft.plan.id)).plan.id));
      expect(next.plan.targets).toEqual(initialTargets);
    });

    it('keeps them when the goal was changed before it', async () => {
      const { plan } = await livePlan();
      okOf(
        await saveActiveGoal(
          db,
          principal(),
          plan.clientId,
          { ...goal, activityLevel: 1.55 },
          manifest,
        ),
      );
      const live = await applyCheckIn(plan.clientId, less(plan.targets, 300));
      expect(okOf(await start(live.plan.id)).plan.targets).toEqual(live.plan.targets);
    });

    it('keeps them in a copy of a copy, with new meals in between', async () => {
      const live = await checkedIn();
      const first = await publish(okOf(await start(live.plan.id)).plan.id);
      const second = okOf(await start(first.plan.id));
      okOf(
        await replaceMeals(db, principal(), manifest, second.plan.id, {
          ai,
          expectedGenerationId: second.plan.generationId,
        }),
      );
      const third = okOf(await start((await publish(second.plan.id)).plan.id));
      expect(third.plan).toMatchObject({ version: 5, targets: live.plan.targets });
    });

    it("uses a goal made after the check-in, also when the check-in's draft got new meals", async () => {
      const { plan } = await livePlan();
      const made = await applyToDraft(plan.clientId, less(plan.targets, 300));
      const { initialTargets } = okOf(
        await createGoal(db, principal(), plan.clientId, goal, manifest),
      );
      okOf(
        await replaceMeals(db, principal(), manifest, made.plan.id, {
          ai,
          expectedGenerationId: made.plan.generationId,
        }),
      );
      const live = await publish(made.plan.id);
      expect(live.plan.generationId).not.toBe(made.plan.generationId);
      expect(okOf(await start(live.plan.id)).plan.targets).toEqual(initialTargets);
    });

    it('uses a goal made after the check-in, also when the same check-in is applied again', async () => {
      const live = await checkedIn();
      const { initialTargets } = okOf(
        await createGoal(db, principal(), live.plan.clientId, goal, manifest),
      );
      const again = okOf(
        await generatePlan(db, principal(), manifest, live.plan.clientId, {
          kind: 'ADJUSTMENT',
          targetsOverride: live.plan.targets,
          checkInId: (await checkInOf(live)).id,
          ai,
        }),
      );
      okOf(await discardPlan(db, principal(), again.plan.id));
      expect(okOf(await start(live.plan.id)).plan.targets).toEqual(initialTargets);
    });

    describe('when the goal is saved again', () => {
      const same = { ...goal, activityLevel: 1.55 as const };
      const saveGoal = async (clientId: string, input: SaveActiveGoalInput) =>
        okOf(await saveActiveGoal(db, principal(), clientId, input, manifest));
      const lastSave = async (goalId: string) => {
        const rows = await db
          .select()
          .from(s.auditLog)
          .where(and(eq(s.auditLog.action, 'goal.update'), eq(s.auditLog.resourceId, goalId)))
          .orderBy(desc(s.auditLog.createdAt));
        if (!rows[0]) throw new Error('no goal entry');
        return rows[0];
      };
      const checkedInWith = async (targetKcal?: number) => {
        const { plan } = await livePlan();
        const { initialTargets } = await saveGoal(plan.clientId, { ...same, targetKcal });
        if (!initialTargets) throw new Error('no targets');
        const live = await applyCheckIn(plan.clientId, less(plan.targets, 300));
        return { live, clientId: plan.clientId, goalKcal: initialTargets.kcal };
      };
      const growOlder = (clientId: string) =>
        db.update(s.clients).set({ dob: '1980-01-01' }).where(eq(s.clients.id, clientId));

      it.each([
        ['nothing changed', undefined, {}],
        ['nothing changed and typed calories', 2500, { targetKcal: 2500 }],
        ['only another target weight', undefined, { targetWeightKg: 90 }],
      ])("keeps the check-in's targets with %s", async (_what, typed, change) => {
        const { live, clientId } = await checkedInWith(typed);
        await saveGoal(clientId, { ...same, ...change });
        expect(okOf(await start(live.plan.id)).plan.targets).toEqual(live.plan.targets);
      });

      it.each([
        ['goal type', undefined, { preset: 'LOSE' as const, targetWeightKg: 75 }],
        ['pace', undefined, { rate: 'AGGRESSIVE' as const }],
        ['activity', undefined, { activityLevel: 1.725 as const }],
        ['start weight', undefined, { startWeightKg: 81 }],
        ['typed calories', undefined, { targetKcal: 2500 }],
        ['other typed calories', 2500, { targetKcal: 2600 }],
        ['no typed calories any more', 2500, {}],
      ])('uses the goal with another %s', async (_what, typed, change) => {
        const { live, clientId } = await checkedInWith(typed);
        await saveGoal(clientId, { ...same, ...change });
        const { targets } = okOf(await start(live.plan.id)).plan;
        expect(targets).not.toEqual(live.plan.targets);
      });

      it.each([
        ['worked out again', false],
        ['sent as they were', true],
      ])(
        "keeps the check-in's targets after a birthday, with the calories %s",
        async (_what, sent) => {
          const { live, clientId, goalKcal } = await checkedInWith();
          await growOlder(clientId);
          const saved = await saveGoal(clientId, {
            ...same,
            ...(sent ? { targetKcal: goalKcal } : {}),
          });
          expect(saved.targetKcal === goalKcal).toBe(sent);
          expect(okOf(await start(live.plan.id)).plan.targets).toEqual(live.plan.targets);
        },
      );

      it('logs the calories before the save and whether they were typed', async () => {
        const { clientId } = await checkedInWith(2500);
        const { id } = await saveGoal(clientId, same);
        expect((await lastSave(id)).before).toMatchObject({
          targetKcal: 2500,
          kcalOverridden: true,
        });
        await saveGoal(clientId, same);
        expect((await lastSave(id)).before).toMatchObject({ kcalOverridden: false });
      });

      it.each([
        ['keeps', 'the same', {}, true],
        ['drops', 'other', { targetKcal: 2500 }, false],
      ])(
        "%s the check-in's targets for %s calories in an entry without the mark",
        async (_does, _what, change, keeps) => {
          const { live, clientId } = await checkedInWith();
          const { id } = await saveGoal(clientId, { ...same, ...change });
          const entry = await lastSave(id);
          const { targetKcal: _kcal, kcalOverridden: _typed, ...before } = entry.before ?? {};
          await db.update(s.auditLog).set({ before }).where(eq(s.auditLog.id, entry.id));
          const { targets } = okOf(await start(live.plan.id)).plan;
          expect(targets.kcal === live.plan.targets.kcal).toBe(keeps);
        },
      );
    });

    it('keeps the targets of a second check-in after a copy', async () => {
      const live = await checkedIn();
      const copy = await publish(okOf(await start(live.plan.id)).plan.id);
      okOf(await createGoal(db, principal(), live.plan.clientId, goal, manifest));
      const second = await applyCheckIn(live.plan.clientId, less(copy.plan.targets, 200));
      expect(second.plan.targets.kcal).toBe(live.plan.targets.kcal - 200);
      expect(okOf(await start(second.plan.id)).plan.targets).toEqual(second.plan.targets);
    });

    it.each([
      [1000, 'min'],
      [6000, 'max'],
    ] as const)('moves %i kcal to the %s that is safe today', async (kcal, edge) => {
      const live = await checkedIn(4, { dob: null });
      const targets = { ...live.plan.targets, kcal };
      await db.update(s.mealPlans).set({ targets }).where(eq(s.mealPlans.id, live.plan.id));
      const computed = computeTargets(
        { sex: 'M', ageYears: 30, heightCm: 178, weightKg: 80, activity: 1.55 },
        'MAINTAIN',
        'STANDARD',
      );
      if (!computed.ok) throw new Error('no targets');
      const band = safeKcalBand(computed.value.tdee, 'M', {
        weightKg: 80,
        kcalPerKg: KCAL_PER_KG,
      });
      const draft = okOf(await start(live.plan.id));
      expect(Math.abs(draft.plan.targets.kcal - band[edge])).toBeLessThanOrEqual(1);
      expect(draft.plan.targets.proteinG).toBe(targets.proteinG);
    });

    it('lowers the protein of an old weight-loss plan that no longer fits', async () => {
      const live = await checkedIn();
      const { clientId } = live.plan;
      const body = { heightCm: 150, weightKg: 120 };
      await db
        .update(s.clients)
        .set({ sex: 'F', dob: '1960-01-01', heightCm: body.heightCm, activityLevel: 1.2 })
        .where(eq(s.clients.id, clientId));
      await db
        .update(s.clientGoals)
        .set({ preset: 'LOSE' })
        .where(eq(s.clientGoals.clientId, clientId));
      await db.insert(s.vitals).values({
        clientId,
        outletId: seeded.outletId,
        recordedBy: seeded.coachUserId,
        recordedAt: '2026-10-15T08:00:00Z',
        weightKg: body.weightKg,
      });
      const old = { kcal: 1000, proteinG: 264, fatG: 108, carbsG: 0, fiberG: 14 };
      await db.update(s.mealPlans).set({ targets: old }).where(eq(s.mealPlans.id, live.plan.id));

      const { targets } = okOf(await start(live.plan.id)).plan;
      expect(targets).toEqual(retargetMacros(old, targets.kcal, { ...body, preset: 'LOSE' }));
      expect(targets.fatG).toBe(54);
      expect(targets.proteinG).toBeLessThan(old.proteinG);
      expect(targets.proteinG * 4 + targets.fatG * 9).toBeLessThanOrEqual(targets.kcal);
    });

    it.each(['PUBLISHED', 'NEEDS_REVIEW'] as const)(
      'keeps them in a whole new plan while the live plan is %s',
      async (status) => {
        const live = await checkedIn();
        await db.update(s.mealPlans).set({ status }).where(eq(s.mealPlans.id, live.plan.id));
        const made = await generate(live.plan.clientId);
        expect(made.plan).toMatchObject({ targets: live.plan.targets, checkIn: null });
        const next = okOf(await start((await publish(made.plan.id)).plan.id));
        expect(next.plan.targets).toEqual(live.plan.targets);
      },
    );

    it("makes a whole new plan from a new goal, and from the goal while the check-in's draft is not live", async () => {
      const live = await checkedIn();
      const { initialTargets } = okOf(
        await createGoal(db, principal(), live.plan.clientId, goal, manifest),
      );
      expect((await generate(live.plan.clientId)).plan.targets).toEqual(initialTargets);

      const first = await livePlan();
      await db
        .update(s.mealPlans)
        .set({ status: 'DRAFT' })
        .where(
          eq(
            s.mealPlans.id,
            (await applyCheckIn(first.plan.clientId, less(first.plan.targets, 300))).plan.id,
          ),
        );
      await db
        .update(s.mealPlans)
        .set({ status: 'PUBLISHED' })
        .where(eq(s.mealPlans.id, first.plan.id));
      expect((await generate(first.plan.clientId)).plan.targets).toEqual(first.plan.targets);
    });

    it('refuses without a full profile', async () => {
      const live = await checkedIn();
      await db
        .update(s.clients)
        .set({ heightCm: null })
        .where(eq(s.clients.id, live.plan.clientId));
      expect(await start(live.plan.id)).toMatchObject({
        ok: false,
        error: { code: 'CLIENT_PROFILE_INCOMPLETE' },
      });
    });
  });
});
