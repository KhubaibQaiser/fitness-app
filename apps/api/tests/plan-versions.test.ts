import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { and, eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { TOKEN_TRANSPORT_BODY, TOKEN_TRANSPORT_HEADER } from '@gymos/core';
import { MEAL_TEMPLATES } from '@gymos/core/nutrition';
import type * as Rbac from '@gymos/core/rbac';
import { schema as s, seed, type Db, type SeedResult } from '@gymos/db';
import { hashPassword, resetPrincipalCache } from '@gymos/modules/identity';
import {
  resetManifestCache,
  resetRegistryCache,
  tenantManifestSchema,
} from '@gymos/modules/tenancy';
import { buildApp, type App } from '../src/app';
import {
  foodList,
  planCheckResponse,
  planDiffResponse,
  planDriftResponse,
  planResultList,
  planVersionList,
  planWithItems,
} from '../src/schemas';

/** Actions `can` refuses whatever the role, so a test can take away one grant at a time. */
const denied = vi.hoisted(() => new Set<string>());
vi.mock('@gymos/core/rbac', async (importOriginal) => {
  const actual = await importOriginal<typeof Rbac>();
  return {
    ...actual,
    can: (...args: Parameters<typeof actual.can>) => !denied.has(args[1]) && actual.can(...args),
  };
});

const JWT_SECRET = 'a-test-jwt-access-secret-that-is-long-enough';
const PASSWORD = 'plan-versions-test-password';
const TARGETS = { kcal: 2000, proteinG: 150, fatG: 60, carbsG: 200, fiberG: 30 };
/** Exactly the targets: the fixture's single item of a plan without a generation. */
const ON_TARGET = { kcal: 2000, proteinG: 150, fatG: 60, carbsG: 200 };

const manifest = tenantManifestSchema.parse(
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '../../../infra/tenants/pilot.json'), 'utf8'),
  ),
);

let app: App;
let db: Db;
let seeded: SeedResult;
let foodId = '';
let otherFoodId = '';
/** `foodId`'s catalog fiber per 100 g, so one 100 g item carries exactly this much. */
let foodFiberG = 0;
/** The seeded coach: COACH and org-wide ORG_ADMIN, assigned the demo client. */
let tokenCoach = '';
/** A COACH-only coach in the same outlet, assigned one client of their own. */
let tokenOtherCoach = '';
/** The org-wide admin and coach of another organization. */
let tokenOtherOrg = '';
let otherCoachClientId = '';
let otherCoachPlanId = '';
let otherOrgClientId = '';
let otherOrgPlanId = '';
let otherOrgCoachId = '';

const addUser = async (
  email: string,
  memberships: { role: 'COACH' | 'ORG_ADMIN'; orgId: string; outletId?: string }[],
) => {
  const [user] = await db
    .insert(s.users)
    .values({ email, name: email, locale: 'en', passwordHash: await hashPassword(PASSWORD) })
    .returning();
  if (!user) throw new Error('user insert failed');
  await db.insert(s.memberships).values(memberships.map((m) => ({ userId: user.id, ...m })));
  const [coach] = await db.insert(s.coaches).values({ userId: user.id }).returning();
  if (!coach) throw new Error('coach insert failed');
  return coach.id;
};

const addAssignedClient = async (name: string, outletId: string, coachId: string) => {
  const [client] = await db.insert(s.clients).values({ outletId, name, sex: 'F' }).returning();
  if (!client) throw new Error('client insert failed');
  await db.insert(s.coachAssignments).values({ coachId, clientId: client.id, outletId });
  return client.id;
};

type PlanRow = Partial<typeof s.mealPlans.$inferInsert> & { clientId: string; version: number };

/**
 * A plan row, its generation (when `mealCount` is given) and items. Each of `days` (an option's
 * number) gets one item per meal of the pattern at that meal's share of the kcal target, so it is in
 * range; without a `mealCount` it gets one on-target item. `rows` are explicit items instead.
 */
const addPlan = async (
  row: PlanRow,
  opts: {
    days?: number[];
    rows?: { day: number; mealIndex: number; kcal: number }[];
    mealCount?: 3 | 4 | 5;
    checkInId?: string;
    restrictionCodes?: string[];
  } = {},
) => {
  const [client] = await db
    .select({ outletId: s.clients.outletId })
    .from(s.clients)
    .where(eq(s.clients.id, row.clientId));
  if (!client) throw new Error('client missing');
  const coachId = row.coachId ?? seeded.coachId;
  const [generation] =
    opts.mealCount === undefined
      ? []
      : await db
          .insert(s.planGenerations)
          .values({
            clientId: row.clientId,
            outletId: client.outletId,
            coachId,
            status: 'SUCCEEDED',
            inputs: {
              ...(opts.checkInId === undefined ? {} : { checkInId: opts.checkInId }),
              ...(opts.restrictionCodes === undefined
                ? {}
                : { restrictionCodes: opts.restrictionCodes }),
            },
            config: { mealCount: opts.mealCount },
          })
          .returning();
  const [plan] = await db
    .insert(s.mealPlans)
    .values({
      coachId,
      outletId: client.outletId,
      status: 'DRAFT',
      targets: TARGETS,
      ...(generation ? { generationId: generation.id } : {}),
      ...row,
    })
    .returning();
  if (!plan) throw new Error('plan insert failed');
  const days = opts.days ?? [];
  const pattern = opts.mealCount === undefined ? undefined : MEAL_TEMPLATES[opts.mealCount];
  const rows =
    opts.rows ??
    days.flatMap((day) =>
      pattern === undefined
        ? [{ day, mealIndex: 0, kcal: ON_TARGET.kcal }]
        : pattern.map((meal, mealIndex) => ({
            day,
            mealIndex,
            kcal: Math.round(TARGETS.kcal * meal.share),
          })),
    );
  if (rows.length > 0) {
    await db.insert(s.mealPlanItems).values(
      rows.map(({ day, mealIndex, kcal }) => ({
        planId: plan.id,
        day,
        mealIndex,
        mealSlot: pattern?.[mealIndex]?.slot ?? ('lunch' as const),
        mealName: 'Meal',
        foodId,
        portionGrams: 100,
        // Macros at the same share of the targets as the kcal (a single on-target item: all of them).
        macros: {
          kcal,
          proteinG: (ON_TARGET.proteinG * kcal) / ON_TARGET.kcal,
          fatG: (ON_TARGET.fatG * kcal) / ON_TARGET.kcal,
          carbsG: (ON_TARGET.carbsG * kcal) / ON_TARGET.kcal,
        },
      })),
    );
  }
  return plan.id;
};

const login = async (email: string) => {
  const res = await app.request('/v1/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  expect(res.status).toBe(200);
  return ((await res.json()) as { accessToken: string }).accessToken;
};

const call = (token: string, url: string, body?: unknown) =>
  app.request(url, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

const okJson = async (res: Response) => {
  expect(res.status, await res.clone().text()).toBe(200);
  return (await res.json()) as unknown;
};

const versionsUrl = (clientId: string) => `/v1/clients/${clientId}/meal-plans`;
const driftUrl = (planId: string) => `/v1/meal-plans/${planId}/drift`;

const versionsOf = async (clientId: string) =>
  planVersionList.parse(await okJson(await call(tokenCoach, versionsUrl(clientId)))).items;

/** A problem body without its per-request id, to compare two answers. */
const problemOf = async (res: Response) => {
  const { requestId: _requestId, ...rest } = (await res.json()) as Record<string, unknown>;
  return rest;
};

/** `token` reads `own`, and gets the same 404 for `foreign` as for `missing`. */
const expectHidden = async (token: string, own: string, foreign: string, missing: string) => {
  expect((await call(token, own)).status, own).toBe(200);
  const res = await call(token, foreign);
  expect(res.status, foreign).toBe(404);
  expect(await problemOf(res), foreign).toEqual(await problemOf(await call(token, missing)));
};

beforeAll(async () => {
  resetManifestCache();
  resetRegistryCache();
  resetPrincipalCache();
  const pglite = drizzle(new PGlite(), { schema: s });
  await migrate(pglite, {
    migrationsFolder: path.resolve(import.meta.dirname, '../../../packages/db/migrations'),
  });
  db = pglite as unknown as Db;
  seeded = await seed(db, {
    coachPasswordHash: await hashPassword(PASSWORD),
    tenantManifest: manifest as unknown as Record<string, unknown>,
    tenantSlug: manifest.slug,
  });
  const [food, otherFood] = await db
    .select({ id: s.foods.id, per100g: s.foods.per100g })
    .from(s.foods)
    .where(sql`${s.foods.allergenTags} = '{}' and (${s.foods.per100g}->>'fiberG')::float8 > 0`)
    .limit(2);
  if (!food || !otherFood) throw new Error('seed has too few allergen-free foods with fiber');
  foodId = food.id;
  otherFoodId = otherFood.id;
  foodFiberG = food.per100g.fiberG;

  const { orgId, outletId } = seeded;
  const otherCoachId = await addUser('coach-b@pilot.local', [{ role: 'COACH', orgId, outletId }]);
  otherCoachClientId = await addAssignedClient('Coach B client', outletId, otherCoachId);
  otherCoachPlanId = await addPlan(
    { clientId: otherCoachClientId, coachId: otherCoachId, version: 1 },
    { days: [1] },
  );

  const [otherOrg] = await db.insert(s.organizations).values({ name: 'Other Chain' }).returning();
  if (!otherOrg) throw new Error('org insert failed');
  const [otherOutlet] = await db
    .insert(s.outlets)
    .values({ orgId: otherOrg.id, name: 'Other Branch', timezone: 'Asia/Karachi' })
    .returning();
  if (!otherOutlet) throw new Error('outlet insert failed');
  otherOrgCoachId = await addUser('admin@other.local', [
    { role: 'COACH', orgId: otherOrg.id, outletId: otherOutlet.id },
    { role: 'ORG_ADMIN', orgId: otherOrg.id },
  ]);
  otherOrgClientId = await addAssignedClient('Other org client', otherOutlet.id, otherOrgCoachId);
  otherOrgPlanId = await addPlan(
    { clientId: otherOrgClientId, coachId: otherOrgCoachId, version: 1 },
    { days: [1] },
  );

  app = buildApp({ db, manifest, env: { JWT_ACCESS_SECRET: JWT_SECRET, AI_MODE: 'fallback' } });
  tokenCoach = await login('coach@pilot.local');
  tokenOtherCoach = await login('coach-b@pilot.local');
  tokenOtherOrg = await login('admin@other.local');
});

describe('GET /v1/clients/{clientId}/meal-plans (versions)', () => {
  let clientId = '';
  let checkIn = { id: '', scheduledFor: '' };

  beforeAll(async () => {
    const { outletId } = seeded;
    clientId = await addAssignedClient('Versions client', outletId, seeded.coachId);
    const [goal] = await db
      .insert(s.clientGoals)
      .values({
        clientId,
        outletId,
        preset: 'LOSE',
        rate: 'STANDARD',
        startDate: '2026-07-01',
        startWeightKg: 80,
        expectedWeeklyDeltaKg: -0.5,
      })
      .returning();
    if (!goal) throw new Error('goal insert failed');
    const [due] = await db
      .insert(s.checkIns)
      .values({ clientId, outletId, goalId: goal.id, scheduledFor: '2026-07-30' })
      .returning();
    if (!due) throw new Error('check-in insert failed');
    checkIn = { id: due.id, scheduledFor: due.scheduledFor };
    await addPlan(
      { clientId, version: 1, status: 'SUPERSEDED', publishedAt: '2026-07-01T09:00:00Z' },
      { mealCount: 3 },
    );
    await addPlan(
      { clientId, version: 2, status: 'NEEDS_REVIEW', publishedAt: '2026-08-06T09:00:00Z' },
      { mealCount: 4 },
    );
    await addPlan(
      { clientId, version: 3, status: 'PUBLISHED', publishedAt: '2026-08-20T09:00:00Z' },
      { mealCount: 4 },
    );
    await addPlan({ clientId, version: 4 }, { mealCount: 5, checkInId: checkIn.id });
  });

  it('answers 200 with exactly the documented shape', async () => {
    const body = await okJson(await call(tokenCoach, versionsUrl(clientId)));
    // parse() drops keys the schema doesn't document, so equality also rules out extra fields.
    expect(planVersionList.parse(body)).toEqual(body);
  });

  it('lists every status newest first, with the data for each label', async () => {
    const versions = await versionsOf(clientId);
    expect(versions.map((v) => [v.version, v.status])).toEqual([
      [4, 'DRAFT'],
      [3, 'PUBLISHED'],
      [2, 'NEEDS_REVIEW'],
      [1, 'SUPERSEDED'],
    ]);
    // "Draft v4 · created … from check-in", "v3 · Published 20 Aug · 2,000 kcal".
    const [draft, live, review, superseded] = versions;
    expect(draft).toMatchObject({ publishedAt: null, mealCount: 5, checkIn });
    expect(draft?.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(live).toMatchObject({
      publishedAt: '2026-08-20T09:00:00.000Z',
      checkIn: null,
      startedFrom: null,
      targets: TARGETS,
    });
    expect(review?.publishedAt).toBe('2026-08-06T09:00:00.000Z');
    expect(superseded).toMatchObject({ publishedAt: '2026-07-01T09:00:00.000Z', mealCount: 3 });
  });

  it('answers 404 for a client that does not exist', async () => {
    expect((await call(tokenCoach, versionsUrl(crypto.randomUUID()))).status).toBe(404);
  });

  it("answers another coach's client and another organization's 404, as a missing one", async () => {
    const missing = versionsUrl(crypto.randomUUID());
    const mine = versionsUrl(clientId);
    await expectHidden(tokenOtherCoach, versionsUrl(otherCoachClientId), mine, missing);
    await expectHidden(tokenOtherOrg, versionsUrl(otherOrgClientId), mine, missing);
    await expectHidden(tokenCoach, mine, versionsUrl(otherOrgClientId), missing);
  });
});

describe('GET /v1/clients/{clientId}/meal-plans/results', () => {
  const resultsUrl = (clientId: string) => `/v1/clients/${clientId}/meal-plans/results`;
  let clientId = '';
  let firstPlanId = '';

  beforeAll(async () => {
    const { outletId } = seeded;
    clientId = await addAssignedClient('Results client', outletId, seeded.coachId);
    const [goal] = await db
      .insert(s.clientGoals)
      .values({
        clientId,
        outletId,
        preset: 'GAIN',
        rate: 'STANDARD',
        startDate: '2026-07-01',
        startWeightKg: 80,
        expectedWeeklyDeltaKg: 0.25,
      })
      .returning();
    if (!goal) throw new Error('goal insert failed');
    const [generation] = await db
      .insert(s.planGenerations)
      .values({
        clientId,
        outletId,
        coachId: seeded.coachId,
        status: 'SUCCEEDED',
        inputs: { preset: 'LOSE', rate: 'STANDARD', targets: TARGETS, expectedWeeklyDeltaKg: -0.5 },
        config: { mealCount: 3 },
      })
      .returning();
    if (!generation) throw new Error('generation insert failed');
    firstPlanId = await addPlan({
      clientId,
      version: 1,
      status: 'SUPERSEDED',
      publishedAt: '2026-07-01T09:00:00Z',
      generationId: generation.id,
    });
    await addPlan({
      clientId,
      version: 2,
      status: 'PUBLISHED',
      publishedAt: '2026-07-29T09:00:00Z',
    });
    await addPlan({ clientId, version: 3 });
    for (const [date, weightKg, adherenceRating] of [
      ['2026-07-08', 80, 4],
      ['2026-07-15', 79.5, 4],
      ['2026-07-22', 79, 5],
      ['2026-07-29', 78.5, 4],
    ] as const) {
      const [reading] = await db
        .insert(s.vitals)
        .values({
          clientId,
          outletId,
          recordedAt: `${date}T12:00:00Z`,
          recordedBy: seeded.coachUserId,
          weightKg,
        })
        .returning();
      if (!reading) throw new Error('vitals insert failed');
      await db.insert(s.checkIns).values({
        clientId,
        outletId,
        goalId: goal.id,
        scheduledFor: date,
        status: 'COMPLETED',
        completedAt: `${date}T12:00:00Z`,
        vitalsId: reading.id,
        adherenceRating,
      });
    }
  });

  it('Given an old weight loss plan and a weight gain goal today, When results are read, Then the plan keeps its own goal (O496)', async () => {
    const body = await okJson(await call(tokenCoach, resultsUrl(clientId)));
    expect(planResultList.parse(body)).toEqual(body);
    const { items } = planResultList.parse(body);
    expect(items.map((r) => r.version)).toEqual([2, 1]);
    expect(items[1]).toEqual({
      planId: firstPlanId,
      version: 1,
      from: '2026-07-01',
      to: '2026-07-29',
      weeks: 4,
      weeklyChangeKg: -0.5,
      progress: {
        change: { changeKg: -1.5, days: 21, weighIns: 4 },
        pace: {
          kgPerWeek: -0.5,
          lowKgPerWeek: -0.79,
          highKgPerWeek: -0.21,
          marginKgPerWeek: 0.29,
        },
      },
      enoughData: true,
      tooEarlyToTell: false,
      rapidLoss: false,
      goal: { preset: 'LOSE', rate: 'STANDARD', expectedWeeklyDeltaKg: -0.5, estimated: false },
      checkIns: { done: 4, expected: 4 },
      adherence: 4.3,
      weighIns: [
        { date: '2026-07-08', weightKg: 80 },
        { date: '2026-07-15', weightKg: 79.5 },
        { date: '2026-07-22', weightKg: 79 },
        { date: '2026-07-29', weightKg: 78.5 },
      ],
      ratings: [4, 4, 5, 4],
    });
    expect(items[0]).toMatchObject({ to: null, weeklyChangeKg: null, goal: null, adherence: null });
  });

  it('needs every read it shows', async () => {
    for (const action of ['plan.read', 'checkin.read', 'vitals.read', 'goal.read']) {
      denied.add(action);
      const res = await call(tokenCoach, resultsUrl(clientId));
      denied.delete(action);
      expect(res.status, action).toBe(404);
    }
  });

  it("answers another coach's client and another organization's 404, as a missing one", async () => {
    const missing = resultsUrl(crypto.randomUUID());
    const mine = resultsUrl(clientId);
    await expectHidden(tokenOtherCoach, resultsUrl(otherCoachClientId), mine, missing);
    await expectHidden(tokenOtherOrg, resultsUrl(otherOrgClientId), mine, missing);
    await expectHidden(tokenCoach, mine, resultsUrl(otherOrgClientId), missing);
  });
});

describe('GET /v1/meal-plans/{id}', () => {
  it('answers 200 with exactly the documented shape, mealCount included', async () => {
    const body = await okJson(await call(tokenOtherCoach, `/v1/meal-plans/${otherCoachPlanId}`));
    expect(planWithItems.parse(body)).toEqual(body);
  });

  it("answers another coach's plan and another organization's 404, as a missing one", async () => {
    const planUrl = (id: string) => `/v1/meal-plans/${id}`;
    const missing = planUrl(crypto.randomUUID());
    await expectHidden(tokenOtherOrg, planUrl(otherOrgPlanId), planUrl(otherCoachPlanId), missing);
    await expectHidden(
      tokenOtherCoach,
      planUrl(otherCoachPlanId),
      planUrl(otherOrgPlanId),
      missing,
    );
  });
});

describe('household units (O490)', () => {
  const foods = async (token = tokenCoach) =>
    foodList.parse(await okJson(await call(token, '/v1/foods'))).items;

  const foodNamed = async (name: string) => {
    const food = (await foods()).find((f) => f.name === name);
    if (food === undefined) throw new Error(`no food ${name}`);
    return food;
  };

  it('GET /v1/foods gives the unit, its step and the most for one meal, and needs a sign-in', async () => {
    const body = await okJson(await call(tokenCoach, '/v1/foods'));
    expect(foodList.parse(body)).toEqual(body);
    expect((await foodNamed('White rice (cooked)')).unit).toEqual({
      name: 'cup',
      grams: 160,
      step: 0.25,
      max: 3,
      maxGrams: 480,
    });
    expect((await foodNamed('Desi ghee')).unit).toEqual({
      name: 'tsp',
      grams: 4.2,
      step: 0.5,
      max: 2,
      maxGrams: 8.4,
    });
    expect((await foodNamed('Banana')).unit).toMatchObject({ name: 'piece', step: 1, max: 2 });
    expect((await app.request('/v1/foods')).status).toBe(401);
  });

  it('a plan item follows its food through an amount change and a swap', async () => {
    const clientId = await addAssignedClient('Units client', seeded.outletId, seeded.coachId);
    const planId = await addPlan({ clientId, version: 1 }, { days: [1] });
    const patch = async (op: Record<string, unknown>) => {
      const res = await app.request(`/v1/meal-plans/${planId}`, {
        method: 'PATCH',
        headers: { authorization: `Bearer ${tokenCoach}`, 'content-type': 'application/json' },
        body: JSON.stringify({ ops: [op] }),
      });
      const [item] = planWithItems.parse(await okJson(res)).items;
      if (item === undefined) throw new Error('the plan lost its item');
      return item;
    };
    const [first] = planWithItems.parse(
      await okJson(await call(tokenCoach, `/v1/meal-plans/${planId}`)),
    ).items;
    if (first === undefined) throw new Error('the plan has no item');

    const rice = await foodNamed('White rice (cooked)');
    await patch({ op: 'swap', itemId: first.id, foodId: rice.id });
    const more = await patch({ op: 'set-portion', itemId: first.id, portionGrams: 200 });
    expect(more).toMatchObject({ portionGrams: 200, amount: 1.25, unit: rice.unit });

    const banana = await foodNamed('Banana');
    const swapped = await patch({ op: 'swap', itemId: first.id, foodId: banana.id });
    expect(swapped.unit).toEqual(banana.unit);
    expect(swapped).toMatchObject({ amount: 2, portionGrams: 236, macros: { kcal: 210 } });

    await patch({
      op: 'override-macros',
      itemId: first.id,
      macros: { kcal: 400, proteinG: 1, fatG: 1, carbsG: 1 },
    });
    const riceAgain = await patch({ op: 'swap', itemId: first.id, foodId: rice.id });
    expect(riceAgain).toMatchObject({ amount: 2, macrosSource: 'food_db', macros: { kcal: 416 } });
  });

  it('counts a food with no serving unit in grams', async () => {
    const [plain] = await db
      .insert(s.foods)
      .values({
        source: 'curated',
        name: 'Plain test food',
        foodGroup: 'veg',
        dietaryFlags: { halalStatus: 'HALAL', vegetarian: true, vegan: true },
        per100g: { kcal: 20, proteinG: 1, fatG: 0, carbsG: 4, fiberG: 1 },
      })
      .returning();
    if (!plain) throw new Error('food insert failed');
    expect((await foodNamed('Plain test food')).unit).toEqual({
      name: 'g',
      grams: 1,
      step: 10,
      max: null,
      maxGrams: null,
    });
    await db.delete(s.foods).where(eq(s.foods.id, plain.id));
  });
});

describe('GET /v1/meal-plans/{id}/drift', () => {
  let planId = '';
  // A 3-meal plan at 2000 kcal: breakfast 560, lunch 940, dinner 500.
  const ROWS = [
    { day: 1, mealIndex: 0, kcal: 560 },
    { day: 2, mealIndex: 0, kcal: 600 }, // +7%, out of the pilot's 5
    { day: 1, mealIndex: 1, kcal: 940 },
    { day: 1, mealIndex: 1, kcal: 0 }, // a second item of the same option
  ];

  beforeAll(async () => {
    const clientId = await addAssignedClient('Drift client', seeded.outletId, seeded.coachId);
    planId = await addPlan({ clientId, version: 1 }, { mealCount: 3, rows: ROWS });
  });

  it('answers 200 with exactly the documented shape', async () => {
    const body = await okJson(await call(tokenCoach, driftUrl(planId)));
    expect(planDriftResponse.parse(body)).toEqual(body);
  });

  it("checks each option against its meal's share with the tenant's tolerance, and a meal with none is off (O17)", async () => {
    const drift = planDriftResponse.parse(await okJson(await call(tokenCoach, driftUrl(planId))));
    expect(drift).toMatchObject({
      planId,
      kcalTolerancePct: manifest.aiConfig.kcalTolerancePct,
      optionsInRange: 2,
    });
    expect(
      drift.options.map((o) => [o.mealIndex, o.option, o.aboutKcal, o.offPct, o.inRange, o.empty]),
    ).toEqual([
      [0, 1, 560, 0, true, false],
      [0, 2, 560, 7, false, false],
      [1, 1, 940, 0, true, false],
      [2, 1, 500, null, false, true],
    ]);
    expect(drift.options[1]).toMatchObject({ kcal: 600, proteinG: 45 });
    expect(drift.options[3]).toMatchObject({ kcal: 0, proteinG: 0, fatG: 0, carbsG: 0, fiberG: 0 });
  });

  it("sums each option's fiber from the catalog by grams", async () => {
    const drift = planDriftResponse.parse(await okJson(await call(tokenCoach, driftUrl(planId))));
    expect(drift.options[0]?.fiberG).toBeCloseTo(foodFiberG, 6);
    // Two more items on meal 0's option 1 add their fiber to that option only.
    await db.insert(s.mealPlanItems).values(
      [50, 250].map((portionGrams) => ({
        planId,
        day: 1,
        mealIndex: 0,
        mealSlot: 'breakfast' as const,
        mealName: 'Breakfast',
        foodId,
        portionGrams,
        macros: { kcal: 0, proteinG: 0, fatG: 0, carbsG: 0 },
      })),
    );
    const after = planDriftResponse.parse(await okJson(await call(tokenCoach, driftUrl(planId))));
    expect(after.options[0]?.fiberG).toBeCloseTo(foodFiberG * 4, 6);
    expect(after.options[1]?.fiberG).toBeCloseTo(foodFiberG, 6);
  });

  it('answers 404 for a plan that does not exist', async () => {
    expect((await call(tokenCoach, driftUrl(crypto.randomUUID()))).status).toBe(404);
  });

  it("answers another coach's plan and another organization's 404, as a missing one", async () => {
    const missing = driftUrl(crypto.randomUUID());
    const mine = driftUrl(planId);
    await expectHidden(tokenOtherCoach, driftUrl(otherCoachPlanId), mine, missing);
    await expectHidden(tokenOtherOrg, driftUrl(otherOrgPlanId), mine, missing);
    await expectHidden(tokenCoach, mine, driftUrl(otherOrgPlanId), missing);
  });
});

describe('GET /v1/meal-plans/{id}/diff', () => {
  const diffUrl = (planId: string) => `/v1/meal-plans/${planId}/diff`;
  const diffOf = async (planId: string) =>
    planDiffResponse.parse(await okJson(await call(tokenCoach, diffUrl(planId))));
  let live = '';
  let draft = '';

  beforeAll(async () => {
    const clientId = await addAssignedClient('Diff client', seeded.outletId, seeded.coachId);
    live = await addPlan(
      { clientId, version: 1, status: 'PUBLISHED', publishedAt: '2026-08-06T09:00:00Z' },
      { days: [1] },
    );
    draft = await addPlan({ clientId, version: 2 }, { days: [1, 2] });
    await db
      .update(s.mealPlanItems)
      .set({ portionGrams: 150, macros: { ...ON_TARGET, kcal: 3000 } })
      .where(and(eq(s.mealPlanItems.planId, draft), eq(s.mealPlanItems.day, 1)));
  });

  it('answers 200 with exactly the documented shape', async () => {
    const body = await okJson(await call(tokenCoach, diffUrl(draft)));
    expect(planDiffResponse.parse(body)).toEqual(body);
  });

  it('lists the changes from the live version, and none for the live version itself', async () => {
    expect(await diffOf(draft)).toMatchObject({
      planId: draft,
      live: { id: live, version: 1 },
      entries: [
        {
          mealIndex: 0,
          option: 1,
          slot: 'lunch',
          foodId,
          kind: 'portion',
          fromGrams: 100,
          toGrams: 150,
          kcalDelta: 1000,
        },
        {
          mealIndex: 0,
          option: 2,
          slot: 'lunch',
          foodId,
          kind: 'added',
          toGrams: 100,
          kcalDelta: 2000,
        },
      ],
    });
    expect(await diffOf(live)).toEqual({
      planId: live,
      live: { id: live, version: 1 },
      entries: [],
    });
  });

  it("gives each change in the food's unit, as the plans themselves do", async () => {
    const itemOf = async (planId: string) => {
      const plan = planWithItems.parse(
        await okJson(await call(tokenCoach, `/v1/meal-plans/${planId}`)),
      );
      const item = plan.items.find((i) => i.day === 1);
      if (!item) throw new Error('the plan has no option 1');
      return item;
    };
    const [before, after] = [await itemOf(live), await itemOf(draft)];
    expect(after.amount).not.toBe(before.amount);
    const [portion, added] = (await diffOf(draft)).entries;
    expect(portion).toMatchObject({
      unit: before.unit,
      fromAmount: before.amount,
      toAmount: after.amount,
    });
    expect(added).toMatchObject({ unit: before.unit, toAmount: before.amount });
    expect(added).not.toHaveProperty('fromAmount');
  });

  it('answers no live version and no entries for a client without one, whatever others publish', async () => {
    const clientId = await addAssignedClient('No live client', seeded.outletId, seeded.coachId);
    const only = await addPlan({ clientId, version: 1 }, { days: [1] });
    expect(await diffOf(only)).toEqual({ planId: only, live: null, entries: [] });
  });

  it('answers 404 for a plan that does not exist', async () => {
    expect((await call(tokenCoach, diffUrl(crypto.randomUUID()))).status).toBe(404);
  });

  it("answers another coach's plan and another organization's 404, as a missing one", async () => {
    const missing = diffUrl(crypto.randomUUID());
    await expectHidden(tokenOtherCoach, diffUrl(otherCoachPlanId), diffUrl(draft), missing);
    await expectHidden(tokenOtherOrg, diffUrl(otherOrgPlanId), diffUrl(draft), missing);
    await expectHidden(tokenCoach, diffUrl(draft), diffUrl(otherOrgPlanId), missing);
  });
});

describe('POST /v1/meal-plans/{id}/publish checks each option (O17)', () => {
  it('refuses an option on kcal but off on protein without the acknowledgement', async () => {
    const clientId = await addAssignedClient('Off macro client', seeded.outletId, seeded.coachId);
    const planId = await addPlan({ clientId, version: 1 }, { days: [1, 2], mealCount: 3 });
    await db
      .update(s.mealPlanItems)
      .set({ macros: { kcal: 560, proteinG: 5, fatG: 16.8, carbsG: 56 } })
      .where(
        and(
          eq(s.mealPlanItems.planId, planId),
          eq(s.mealPlanItems.mealIndex, 0),
          eq(s.mealPlanItems.day, 2),
        ),
      );
    const refused = await call(tokenCoach, `/v1/meal-plans/${planId}/publish`, { reviewed: true });
    expect(refused.status).toBe(422);
    expect(await refused.json()).toMatchObject({
      code: 'DRIFT_ACK_REQUIRED',
      detail: 'options=0:2',
    });
    const drift = planDriftResponse.parse(await okJson(await call(tokenCoach, driftUrl(planId))));
    expect(drift.macroTolerancePct).toBe(manifest.aiConfig.macroTolerancePct);
    expect(drift.options.find((o) => o.mealIndex === 0 && o.option === 2)).toMatchObject({
      offPct: 0,
      inRange: false,
    });
    const published = await call(tokenCoach, `/v1/meal-plans/${planId}/publish`, {
      reviewed: true,
      acknowledgeDrift: true,
    });
    expect(published.status).toBe(200);
  });

  it('refuses a meal with no option without the drift acknowledgement and publishes with it', async () => {
    const clientId = await addAssignedClient('Empty meal client', seeded.outletId, seeded.coachId);
    // Breakfast and lunch hold an in-range option; dinner (meal 2) holds none.
    const planId = await addPlan(
      { clientId, version: 1 },
      {
        mealCount: 3,
        rows: [
          { day: 1, mealIndex: 0, kcal: 560 },
          { day: 1, mealIndex: 1, kcal: 940 },
        ],
      },
    );

    const refused = await call(tokenCoach, `/v1/meal-plans/${planId}/publish`, { reviewed: true });
    expect(refused.status).toBe(422);
    expect(await refused.json()).toMatchObject({
      code: 'DRIFT_ACK_REQUIRED',
      detail: 'options=2:1',
    });
    expect((await versionsOf(clientId))[0]?.status).toBe('DRAFT');

    const published = await call(tokenCoach, `/v1/meal-plans/${planId}/publish`, {
      reviewed: true,
      acknowledgeDrift: true,
    });
    expect(published.status).toBe(200);
    expect((await versionsOf(clientId))[0]?.status).toBe('PUBLISHED');
  });

  it('names an option that is out of range, and publishes an all-in-range plan without the acknowledgement', async () => {
    const clientId = await addAssignedClient('Off option client', seeded.outletId, seeded.coachId);
    const off = await addPlan(
      { clientId, version: 1 },
      {
        mealCount: 3,
        rows: [
          ...[1, 2].flatMap((day) => [
            { day, mealIndex: 0, kcal: 560 },
            { day, mealIndex: 1, kcal: 940 },
            { day, mealIndex: 2, kcal: day === 2 ? 700 : 500 },
          ]),
        ],
      },
    );
    const refused = await call(tokenCoach, `/v1/meal-plans/${off}/publish`, { reviewed: true });
    expect(refused.status).toBe(422);
    expect(await refused.json()).toMatchObject({
      code: 'DRIFT_ACK_REQUIRED',
      detail: 'options=2:2',
    });

    const full = await addAssignedClient('Full plan client', seeded.outletId, seeded.coachId);
    const planId = await addPlan({ clientId: full, version: 1 }, { days: [1, 2, 3], mealCount: 3 });
    const res = await call(tokenCoach, `/v1/meal-plans/${planId}/publish`, { reviewed: true });
    expect(res.status).toBe(200);
  });
});

describe('POST /v1/meal-plans/{id}/publish compares the plan the coach reviewed', () => {
  type Plan = ReturnType<typeof planWithItems.parse>;
  const read = async (id: string): Promise<Plan> =>
    planWithItems.parse(await okJson(await call(tokenCoach, `/v1/meal-plans/${id}`)));
  const newPlan = async () => {
    const clientId = await addAssignedClient('Reviewed plan', seeded.outletId, seeded.coachId);
    return read(await addPlan({ clientId, version: 1 }, { days: [1, 2], mealCount: 3 }));
  };
  const edit = async (plan: Plan, op: unknown) =>
    okJson(
      await app.request(`/v1/meal-plans/${plan.plan.id}`, {
        method: 'PATCH',
        headers: { authorization: `Bearer ${tokenCoach}`, 'content-type': 'application/json' },
        body: JSON.stringify({ ops: [op] }),
      }),
    );
  const shownOf = (plan: Plan) =>
    plan.items.map(({ id, foodId: food, portionGrams }) => ({ id, foodId: food, portionGrams }));
  const publish = (plan: Plan, shown?: unknown) =>
    call(tokenCoach, `/v1/meal-plans/${plan.plan.id}/publish`, {
      reviewed: true,
      acknowledgeDrift: true,
      ...(shown === undefined ? {} : { shown }),
    });
  const first = (plan: Plan) => {
    const [item] = plan.items;
    if (!item) throw new Error('no item');
    return item;
  };
  const added = { op: 'add', day: 1, mealIndex: 0, mealSlot: 'breakfast', portionGrams: 50 };

  it.each([
    ['a swapped food', (p: Plan) => ({ op: 'swap', itemId: first(p).id, foodId: otherFoodId })],
    [
      'a changed amount',
      (p: Plan) => ({ op: 'set-portion', itemId: first(p).id, portionGrams: 100.1 }),
    ],
    ['an added food', () => ({ ...added, foodId })],
    ['a removed food', (p: Plan) => ({ op: 'remove', itemId: first(p).id })],
  ])('does not publish %s the coach has not seen', async (_name, op) => {
    const page = await newPlan();
    await edit(page, op(page));
    const before = await read(page.plan.id);

    const refused = await publish(page, shownOf(page));
    expect(refused.status, await refused.clone().text()).toBe(409);
    expect(await refused.json()).toMatchObject({
      code: 'PLAN_CHANGED',
      title: 'This plan was changed somewhere else',
    });
    expect(await read(page.plan.id)).toEqual(before);
    expect(before.plan.status).toBe('DRAFT');
    expect((await publish(before, shownOf(before))).status).toBe(200);
  });

  it('says the plan changed when every food the coach saw is gone', async () => {
    const page = await newPlan();
    await db.delete(s.mealPlanItems).where(eq(s.mealPlanItems.planId, page.plan.id));
    const refused = await publish(page, shownOf(page));
    expect(refused.status).toBe(409);
    expect(await refused.json()).toMatchObject({ code: 'PLAN_CHANGED' });
  });

  it('publishes what the API returned, decimals included', async () => {
    const page = await newPlan();
    await edit(page, { op: 'set-portion', itemId: first(page).id, portionGrams: 33.333 });
    const now = await read(page.plan.id);
    expect(now.items.find((i) => i.id === first(page).id)?.portionGrams).toBe(33.3);
    expect((await publish(now, shownOf(now).reverse())).status).toBe(200);
  });

  it('publishes a plan with 201 foods', async () => {
    const page = await newPlan();
    await db.insert(s.mealPlanItems).values(
      Array.from({ length: 201 - page.items.length }, (_, position) => ({
        planId: page.plan.id,
        day: 1,
        mealIndex: 0,
        mealSlot: 'breakfast' as const,
        mealName: 'Meal',
        foodId,
        portionGrams: 10,
        macros: ON_TARGET,
        macrosSource: 'food_db' as const,
        position,
      })),
    );
    const now = await read(page.plan.id);
    expect(now.items).toHaveLength(201);
    expect((await publish(now, shownOf(now))).status).toBe(200);
  });

  it('publishes without shown, as the released app does', async () => {
    const page = await newPlan();
    await edit(page, { ...added, foodId });
    expect((await publish(page)).status).toBe(200);
  });
});

/** The demo client, in order: generate, regenerate a meal, refill an empty draft, apply, diff. */
describe('generated versions of the demo client', () => {
  const generate = async (mealCount: 3 | 4 | 5) =>
    planWithItems.parse(
      await okJson(
        await call(tokenCoach, `/v1/clients/${seeded.demoClientId}/meal-plans/generate`, {
          mealCount,
        }),
      ),
    );
  const generationConfig = async (generationId: string | null) => {
    const [row] = await db
      .select({ config: s.planGenerations.config })
      .from(s.planGenerations)
      .where(eq(s.planGenerations.id, generationId ?? ''));
    return row?.config;
  };
  let firstPlanId = '';

  it("puts the generation's meal pattern on the plan", async () => {
    const { plan } = await generate(4);
    firstPlanId = plan.id;
    expect(plan).toMatchObject({ version: 1, status: 'DRAFT', mealCount: 4, checkIn: null });
    expect((await generationConfig(plan.generationId))?.mealCount).toBe(4);
    const read = planWithItems.parse(
      await okJson(await call(tokenCoach, `/v1/meal-plans/${plan.id}`)),
    );
    expect(read.plan.mealCount).toBe(4);
    expect((await versionsOf(seeded.demoClientId))[0]?.mealCount).toBe(4);
  });

  /** Regenerates one meal of the first plan and checks the template it was solved with. */
  const expectRegeneratedAs = async (day: number, mealIndex: number, slot: string) => {
    const res = await call(
      tokenCoach,
      `/v1/meal-plans/${firstPlanId}/days/${day}/meals/${mealIndex}/regenerate`,
      {},
    );
    // The solve is seeded by the clock and may miss tolerance; its refusal still names the template.
    if (res.status === 422) {
      expect(await res.json()).toMatchObject({
        code: 'SOLVER_FAILED',
        detail: expect.stringContaining(`meal ${mealIndex} (${slot})`) as unknown,
      });
      return;
    }
    const body = planWithItems.parse(await okJson(res));
    const meal = body.items.filter((i) => i.day === day && i.mealIndex === mealIndex);
    expect(meal.length).toBeGreaterThan(0);
    expect(new Set(meal.map((i) => i.mealSlot))).toEqual(new Set([slot]));
  };

  it('regenerates a meal from the plan pattern when its day is missing another meal', async () => {
    // Day 2 without its lunch holds 3 meals; inferring the pattern would rebuild the snack as dinner.
    await db
      .delete(s.mealPlanItems)
      .where(
        and(
          eq(s.mealPlanItems.planId, firstPlanId),
          eq(s.mealPlanItems.day, 2),
          eq(s.mealPlanItems.mealIndex, 1),
        ),
      );
    await expectRegeneratedAs(2, 2, 'snack');
  });

  it('regenerates an empty meal of the pattern, and refuses a meal outside it', async () => {
    // Day 2's lunch (meal 1) has no items since the previous test.
    await expectRegeneratedAs(2, 1, 'lunch');
    const outside = await call(
      tokenCoach,
      `/v1/meal-plans/${firstPlanId}/days/2/meals/4/regenerate`,
      {},
    );
    expect(outside.status).toBe(404);
  });

  it('fills an empty draft in place instead of leaving a second empty DRAFT', async () => {
    await db.delete(s.mealPlanItems).where(eq(s.mealPlanItems.planId, firstPlanId));
    const { plan, items } = await generate(3);
    expect(plan).toMatchObject({ id: firstPlanId, version: 1, status: 'DRAFT', mealCount: 3 });
    expect(items.length).toBeGreaterThan(0);
    const versions = await versionsOf(seeded.demoClientId);
    expect(versions.map((v) => [v.version, v.status])).toEqual([[1, 'DRAFT']]);
  });

  it('names the check-in a version came from, and diffs it against the live version', async () => {
    const live = await call(tokenCoach, `/v1/meal-plans/${firstPlanId}/publish`, {
      reviewed: true,
      acknowledgeDrift: true,
    });
    expect(live.status).toBe(200);
    const [checkIn] = await db
      .update(s.checkIns)
      .set({ engineOutput: { type: 'ADJUST_TARGETS', newTargets: TARGETS } })
      .where(and(eq(s.checkIns.clientId, seeded.demoClientId), eq(s.checkIns.status, 'COMPLETED')))
      .returning();
    if (!checkIn) throw new Error('the seed has no completed check-in');

    const applied = (await okJson(
      await call(tokenCoach, `/v1/check-ins/${checkIn.id}/apply`, {}),
    )) as {
      plan: { id: string };
      diff: unknown[];
    };
    const [draft] = await versionsOf(seeded.demoClientId);
    expect(draft).toMatchObject({
      id: applied.plan.id,
      version: 2,
      status: 'DRAFT',
      checkIn: { id: checkIn.id, scheduledFor: checkIn.scheduledFor },
    });

    // The diff read answers what apply answered when it made the draft.
    const diff = planDiffResponse.parse(
      await okJson(await call(tokenCoach, `/v1/meal-plans/${applied.plan.id}/diff`)),
    );
    expect(applied.diff.length).toBeGreaterThan(0);
    expect(diff).toEqual({
      planId: applied.plan.id,
      live: { id: firstPlanId, version: 1 },
      entries: applied.diff,
    });
  });

  it('keeps a draft with items and generates a new version after it', async () => {
    const { plan } = await generate(3);
    expect(plan.version).toBe(3);
    const statuses = (await versionsOf(seeded.demoClientId)).map((v) => [v.version, v.status]);
    expect(statuses).toEqual([
      [3, 'DRAFT'],
      [2, 'DRAFT'],
      [1, 'PUBLISHED'],
    ]);
  });
});

describe('DELETE /v1/meal-plans/{id} (discard)', () => {
  const discard = (token: string, planId: string) =>
    app.request(`/v1/meal-plans/${planId}`, {
      method: 'DELETE',
      headers: { authorization: `Bearer ${token}` },
    });
  const statusOf = async (planId: string) =>
    (
      await db
        .select({ status: s.mealPlans.status })
        .from(s.mealPlans)
        .where(eq(s.mealPlans.id, planId))
    )[0]?.status;

  it('archives a draft, keeps its items, audits it and leaves it out of the version list', async () => {
    const clientId = await addAssignedClient('Discard client', seeded.outletId, seeded.coachId);
    const live = await addPlan(
      { clientId, version: 1, status: 'PUBLISHED', publishedAt: '2026-08-06T09:00:00Z' },
      { days: [1] },
    );
    const draft = await addPlan({ clientId, version: 2 }, { days: [1, 2] });

    const res = await discard(tokenCoach, draft);
    expect(res.status).toBe(204);
    expect((await versionsOf(clientId)).map((v) => v.id)).toEqual([live]);
    const read = planWithItems.parse(
      await okJson(await call(tokenCoach, `/v1/meal-plans/${draft}`)),
    );
    expect(read.plan.status).toBe('ARCHIVED');
    expect(read.items).toHaveLength(2);
    const audit = await db
      .select({ before: s.auditLog.before, after: s.auditLog.after })
      .from(s.auditLog)
      .where(and(eq(s.auditLog.resourceId, draft), eq(s.auditLog.action, 'plan.discard')));
    expect(audit).toEqual([
      { before: { status: 'DRAFT', version: 2 }, after: { status: 'ARCHIVED' } },
    ]);
  });

  it.each(['PUBLISHED', 'SUPERSEDED', 'NEEDS_REVIEW', 'ARCHIVED'] as const)(
    'refuses a %s version and leaves it as it is',
    async (status) => {
      const clientId = await addAssignedClient(
        `Discard ${status}`,
        seeded.outletId,
        seeded.coachId,
      );
      const planId = await addPlan({ clientId, version: 1, status }, { days: [1] });
      const res = await discard(tokenCoach, planId);
      expect(res.status).toBe(422);
      expect(await res.json()).toMatchObject({
        code: 'PLAN_NOT_DISCARDABLE',
        detail: `status=${status}`,
      });
      expect(await statusOf(planId)).toBe(status);
    },
  );

  it("answers another coach's and another organization's draft 404, as a missing one", async () => {
    const clientId = await addAssignedClient('Discard scope', seeded.outletId, seeded.coachId);
    const draft = await addPlan({ clientId, version: 1 }, { days: [1] });
    const otherOrgDraft = await addPlan(
      { clientId: otherOrgClientId, coachId: otherOrgCoachId, version: 2 },
      { days: [1] },
    );
    for (const [token, planId] of [
      [tokenOtherCoach, draft],
      [tokenOtherOrg, draft],
      [tokenCoach, otherOrgDraft],
    ] as const) {
      const res = await discard(token, planId);
      expect(res.status).toBe(404);
      expect(await problemOf(res)).toEqual(
        await problemOf(await discard(token, crypto.randomUUID())),
      );
    }
    expect(await statusOf(draft)).toBe('DRAFT');
    expect(await statusOf(otherOrgDraft)).toBe('DRAFT');
  });

  // No real role passes plan.read on a client without plan.edit, so `can` refuses plan.edit alone.
  it('answers 404 without plan.edit, though plan.read still reads the plan', async () => {
    const clientId = await addAssignedClient('Discard grant', seeded.outletId, seeded.coachId);
    const draft = await addPlan({ clientId, version: 1 }, { days: [1] });
    try {
      denied.add('plan.edit');
      expect((await call(tokenCoach, `/v1/meal-plans/${draft}`)).status).toBe(200);
      const res = await discard(tokenCoach, draft);
      expect(res.status).toBe(404);
      expect(await problemOf(res)).toEqual(
        await problemOf(await discard(tokenCoach, crypto.randomUUID())),
      );
    } finally {
      denied.clear();
    }
    expect(await statusOf(draft)).toBe('DRAFT');
  });

  it('numbers the next generated version after a discarded draft', async () => {
    const before = await versionsOf(seeded.demoClientId);
    const newest = before[0];
    if (newest?.status !== 'DRAFT') throw new Error('the demo client has no draft to discard');
    expect((await discard(tokenCoach, newest.id)).status).toBe(204);
    const res = await call(tokenCoach, `/v1/clients/${seeded.demoClientId}/meal-plans/generate`, {
      mealCount: 3,
    });
    const { plan } = planWithItems.parse(await okJson(res));
    expect(plan.version).toBe(newest.version + 1);
    expect((await versionsOf(seeded.demoClientId)).map((v) => v.id)).not.toContain(newest.id);
  });
});

describe("publish checks the plan against the client's current dietary profile", () => {
  let egg = { id: '', name: '' };

  beforeAll(async () => {
    const [food] = await db
      .select({ id: s.foods.id, name: s.foods.name })
      .from(s.foods)
      .where(sql`'egg' = any(${s.foods.allergenTags})`)
      .limit(1);
    if (!food) throw new Error('seed has no egg food');
    egg = food;
  });

  const setAllergies = async (clientId: string, codes: string[]) => {
    const res = await app.request(`/v1/clients/${clientId}/dietary-profile`, {
      method: 'PUT',
      headers: { authorization: `Bearer ${tokenCoach}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        restrictions: codes.map((code) => ({ type: 'ALLERGY_SEVERE', code })),
      }),
    });
    expect(res.status).toBe(200);
    return (await res.json()) as { planFlagged: boolean };
  };
  /** A zero-macro egg item at dinner, so the day's band doesn't move. */
  const addEggItem = async (planId: string, day: number) => {
    const [item] = await db
      .insert(s.mealPlanItems)
      .values({
        planId,
        day,
        mealIndex: 1,
        mealSlot: 'dinner',
        mealName: 'Dinner',
        foodId: egg.id,
        portionGrams: 50,
        macros: { kcal: 0, proteinG: 0, fatG: 0, carbsG: 0 },
      })
      .returning();
    if (!item) throw new Error('item insert failed');
    return item.id;
  };
  const publish = (planId: string, acknowledgeDrift = false) =>
    call(tokenCoach, `/v1/meal-plans/${planId}/publish`, {
      reviewed: true,
      ...(acknowledgeDrift ? { acknowledgeDrift } : {}),
    });
  const statusOf = async (planId: string) =>
    (
      await db
        .select({ status: s.mealPlans.status })
        .from(s.mealPlans)
        .where(eq(s.mealPlans.id, planId))
    )[0]?.status;
  const OPTIONS = [1, 2, 3];

  it('refuses to publish a draft generated before a dietary profile change', async () => {
    const clientId = await addAssignedClient(
      'Profile change client',
      seeded.outletId,
      seeded.coachId,
    );
    const planId = await addPlan({ clientId, version: 1 }, { days: OPTIONS, mealCount: 3 });
    const items = [await addEggItem(planId, 1), await addEggItem(planId, 3)];
    await setAllergies(clientId, ['allergen:egg']);

    // The drift acknowledgement doesn't override it.
    const res = await publish(planId, true);
    expect(res.status).toBe(422);
    const problem = (await res.json()) as { code: string; detail: string };
    expect(problem.code).toBe('ALLERGEN_CONFLICT');
    for (const [i, day] of [
      [items[0], 1],
      [items[1], 3],
    ] as const) {
      expect(problem.detail).toContain(`${egg.name} (egg, option ${day}, item ${i})`);
    }
    expect(await statusOf(planId)).toBe('DRAFT');
  });

  it('refuses to publish a needs-review plan unchanged, and publishes it once the item is removed', async () => {
    const clientId = await addAssignedClient(
      'Needs review client',
      seeded.outletId,
      seeded.coachId,
    );
    const planId = await addPlan({ clientId, version: 1 }, { days: OPTIONS, mealCount: 3 });
    const itemId = await addEggItem(planId, 2);
    expect((await publish(planId)).status).toBe(200);
    expect((await setAllergies(clientId, ['allergen:egg'])).planFlagged).toBe(true);
    expect(await statusOf(planId)).toBe('NEEDS_REVIEW');

    const refused = await publish(planId);
    expect(refused.status).toBe(422);
    expect(await refused.json()).toMatchObject({ code: 'ALLERGEN_CONFLICT' });
    expect(await statusOf(planId)).toBe('NEEDS_REVIEW');

    const removed = await app.request(`/v1/meal-plans/${planId}`, {
      method: 'PATCH',
      headers: { authorization: `Bearer ${tokenCoach}`, 'content-type': 'application/json' },
      body: JSON.stringify({ ops: [{ op: 'remove', itemId }] }),
    });
    expect(removed.status).toBe(200);
    expect((await publish(planId)).status).toBe(200);
    expect(await statusOf(planId)).toBe('PUBLISHED');
  });

  it('reports the check with the drift: codes at solve, codes now, and each conflict', async () => {
    const clientId = await addAssignedClient(
      'Check report client',
      seeded.outletId,
      seeded.coachId,
    );
    const planId = await addPlan(
      { clientId, version: 1 },
      { days: OPTIONS, mealCount: 3, restrictionCodes: ['religious:halal'] },
    );
    const before = planDriftResponse.parse(await okJson(await call(tokenCoach, driftUrl(planId))));
    expect(before.allergens).toEqual({
      solvedWith: ['religious:halal'],
      checkedAgainst: [],
      conflicts: [],
    });

    const itemId = await addEggItem(planId, 3);
    await setAllergies(clientId, ['allergen:egg', 'allergen:peanut']);
    const after = planDriftResponse.parse(await okJson(await call(tokenCoach, driftUrl(planId))));
    expect(after.allergens).toEqual({
      solvedWith: ['religious:halal'],
      checkedAgainst: ['egg', 'peanut'],
      conflicts: [
        { itemId, foodId: egg.id, foodName: egg.name, day: 3, mealIndex: 1, allergen: 'egg' },
      ],
    });
  });
});

describe('publish and older versions waiting for review', () => {
  it("supersedes the needs-review version, and only that client's", async () => {
    const week = [1, 2];
    const clientId = await addAssignedClient(
      'Older review client',
      seeded.outletId,
      seeded.coachId,
    );
    const older = await addPlan(
      { clientId, version: 1, status: 'NEEDS_REVIEW' },
      { days: week, mealCount: 3 },
    );
    const draft = await addPlan({ clientId, version: 2 }, { days: week, mealCount: 3 });
    const otherClient = await addAssignedClient(
      'Untouched client',
      seeded.outletId,
      seeded.coachId,
    );
    const untouched = await addPlan(
      { clientId: otherClient, version: 1, status: 'NEEDS_REVIEW' },
      { days: week, mealCount: 3 },
    );

    const res = await call(tokenCoach, `/v1/meal-plans/${draft}/publish`, { reviewed: true });
    expect(res.status).toBe(200);
    expect((await versionsOf(clientId)).map((v) => [v.version, v.status])).toEqual([
      [2, 'PUBLISHED'],
      [1, 'SUPERSEDED'],
    ]);
    expect((await versionsOf(otherClient))[0]?.status).toBe('NEEDS_REVIEW');

    const today = (await okJson(await call(tokenCoach, '/v1/today'))) as {
      groups: { plansBlocked: { reason: { planId: string } }[] };
    };
    const blocked = today.groups.plansBlocked.map((i) => i.reason.planId);
    expect(blocked).not.toContain(older);
    expect(blocked).toContain(untouched);
  });
});

describe('publish and other open drafts, O508', () => {
  const statusesOf = async (clientId: string) =>
    (
      await db
        .select({ version: s.mealPlans.version, status: s.mealPlans.status })
        .from(s.mealPlans)
        .where(eq(s.mealPlans.clientId, clientId))
        .orderBy(s.mealPlans.version)
    ).map((p) => [p.version, p.status]);

  it("closes the client's older drafts, keeps their items and leaves a newer draft open", async () => {
    const days = { days: [1, 2], mealCount: 3 as const };
    const clientId = await addAssignedClient('Open drafts', seeded.outletId, seeded.coachId);
    await addPlan({ clientId, version: 1, status: 'PUBLISHED' }, days);
    const older = await addPlan({ clientId, version: 2 }, days);
    const published = await addPlan({ clientId, version: 3 }, days);
    await addPlan({ clientId, version: 4 }, days);
    const otherClient = await addAssignedClient('Own draft', seeded.outletId, seeded.coachId);
    await addPlan({ clientId: otherClient, version: 1 }, days);

    const res = await call(tokenCoach, `/v1/meal-plans/${published}/publish`, { reviewed: true });
    expect(res.status).toBe(200);
    expect(await statusesOf(clientId)).toEqual([
      [1, 'SUPERSEDED'],
      [2, 'ARCHIVED'],
      [3, 'PUBLISHED'],
      [4, 'DRAFT'],
    ]);
    expect(await statusesOf(otherClient)).toEqual([[1, 'DRAFT']]);
    const closed = planWithItems.parse(
      await okJson(await call(tokenCoach, `/v1/meal-plans/${older}`)),
    );
    expect(closed.items).toHaveLength(6);
    const [audit] = await db
      .select({ after: s.auditLog.after })
      .from(s.auditLog)
      .where(and(eq(s.auditLog.resourceId, published), eq(s.auditLog.action, 'plan.publish')));
    expect(audit?.after).toMatchObject({ closedDrafts: [{ id: older, version: 2 }] });
  });

  it('leaves the older draft open when the publish is refused', async () => {
    const clientId = await addAssignedClient('Refused publish', seeded.outletId, seeded.coachId);
    await addPlan({ clientId, version: 1 }, { days: [1], mealCount: 3 });
    const [empty] = await db
      .insert(s.mealPlans)
      .values({
        clientId,
        coachId: seeded.coachId,
        outletId: seeded.outletId,
        version: 2,
        status: 'DRAFT',
        targets: { kcal: 2000, proteinG: 150, fatG: 60, carbsG: 200, fiberG: 30 },
      })
      .returning();
    const res = await call(tokenCoach, `/v1/meal-plans/${empty?.id}/publish`, { reviewed: true });
    expect(res.status).toBe(422);
    expect(await statusesOf(clientId)).toEqual([
      [1, 'DRAFT'],
      [2, 'DRAFT'],
    ]);
  });
});

describe('plan options through the API', () => {
  let clientId = '';
  let planId = '';
  const patch = (token: string, id: string, ops: unknown[]) =>
    app.request(`/v1/meal-plans/${id}`, {
      method: 'PATCH',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ ops }),
    });
  const optionsOf = (items: { day: number; mealIndex: number }[], mealIndex: number) =>
    [...new Set(items.filter((i) => i.mealIndex === mealIndex).map((i) => i.day))].sort();
  const read = async (id: string) =>
    planWithItems.parse(await okJson(await call(tokenCoach, `/v1/meal-plans/${id}`)));

  beforeAll(async () => {
    const [client] = await db
      .insert(s.clients)
      .values({
        outletId: seeded.outletId,
        name: 'Options client',
        sex: 'M',
        dob: '1990-01-01',
        heightCm: 178,
        activityLevel: 1.55,
      })
      .returning();
    if (!client) throw new Error('client insert failed');
    clientId = client.id;
    await db
      .insert(s.coachAssignments)
      .values({ coachId: seeded.coachId, clientId, outletId: seeded.outletId });
    await db.insert(s.clientGoals).values({
      clientId,
      outletId: seeded.outletId,
      preset: 'MAINTAIN',
      rate: 'STANDARD',
      startDate: '2026-10-01',
      startWeightKg: 80,
      expectedWeeklyDeltaKg: 0,
    });
  });

  it('generates four meals of two options each by default, named, with each meal share', async () => {
    const generated = planWithItems.parse(
      await okJson(
        await call(tokenCoach, `/v1/clients/${clientId}/meal-plans/generate`, {
          title: '  Phase one ',
        }),
      ),
    );
    planId = generated.plan.id;
    expect(generated.plan).toMatchObject({ title: 'Phase one', mealCount: 4 });
    expect(generated.meals.map((m) => [m.mealIndex, m.mealSlot, m.share])).toEqual([
      [0, 'breakfast', 0.25],
      [1, 'lunch', 0.35],
      [2, 'snack', 0.12],
      [3, 'dinner', 0.28],
    ]);
    expect(generated.meals[1]?.aboutKcal).toBe(Math.round(generated.plan.targets.kcal * 0.35));
    for (const meal of generated.meals)
      expect(optionsOf(generated.items, meal.mealIndex)).toEqual([1, 2]);
    // The read answers the same meals, and the PDF prints without error.
    expect((await read(planId)).meals).toEqual(generated.meals);
    expect((await call(tokenCoach, `/v1/meal-plans/${planId}/diet-plan.pdf`)).status).toBe(200);
  });

  it('refuses a generate title over 50 characters', async () => {
    const res = await call(tokenCoach, `/v1/clients/${clientId}/meal-plans/generate`, {
      title: 'x'.repeat(51),
    });
    expect(res.status).toBe(422);
  });

  it('adds a third option, and refuses a fourth', async () => {
    const added = await patch(tokenCoach, planId, [{ op: 'add-option', mealIndex: 1 }]);
    const body = planWithItems.parse(await okJson(added));
    expect(optionsOf(body.items, 1)).toEqual([1, 2, 3]);
    expect(optionsOf(body.items, 0)).toEqual([1, 2]);

    const refused = await patch(tokenCoach, planId, [{ op: 'add-option', mealIndex: 1 }]);
    expect(refused.status).toBe(422);
    expect(await refused.json()).toMatchObject({ code: 'OPTION_LIMIT' });
    expect(optionsOf((await read(planId)).items, 1)).toEqual([1, 2, 3]);
  });

  it("removes an option, and refuses to remove a meal's last one", async () => {
    const removed = planWithItems.parse(
      await okJson(
        await patch(tokenCoach, planId, [{ op: 'remove-option', mealIndex: 1, option: 3 }]),
      ),
    );
    expect(optionsOf(removed.items, 1)).toEqual([1, 2]);

    const last = await patch(tokenCoach, planId, [
      { op: 'remove-option', mealIndex: 1, option: 1 },
      { op: 'remove-option', mealIndex: 1, option: 1 },
    ]);
    expect(last.status).toBe(422);
    expect(await last.json()).toMatchObject({ code: 'LAST_OPTION' });
    expect(optionsOf((await read(planId)).items, 1)).toEqual([1, 2]);
  });

  it("fits an option's amounts to its meal's share, and says why when it can not", async () => {
    const option = (items: ReturnType<typeof planWithItems.parse>['items']) =>
      items.filter((i) => i.mealIndex === 1 && i.day === 1);
    const before = option((await read(planId)).items);
    const fit = { op: 'fit-amounts', mealIndex: 1, option: 1 };
    const shown = before.map((i) => ({ id: i.id, foodId: i.foodId }));
    const fitted = planWithItems.parse(
      await okJson(await patch(tokenCoach, planId, [{ ...fit, shown }])),
    );
    expect(option(fitted.items).map((i) => i.id)).toEqual(before.map((i) => i.id));
    expect((await patch(tokenCoach, planId, [{ ...fit, shown: [] }])).status).toBe(409);
    const [first] = before;
    if (!first) throw new Error('no item');
    const twice = await patch(tokenCoach, planId, [
      {
        op: 'add',
        day: 1,
        mealIndex: 1,
        mealSlot: 'lunch',
        foodId: first.foodId,
        portionGrams: 50,
      },
      fit,
    ]);
    expect(twice.status).toBe(422);
    expect(await twice.json()).toMatchObject({
      code: 'FIT_FAILED',
      detail: `reason=DUPLICATE_FOOD, foodId=${first.foodId}`,
    });
    const two = await patch(tokenCoach, planId, [fit, { ...fit, mealIndex: 0 }]);
    expect(two.status).toBe(422);
    expect(await two.json()).toMatchObject({
      errors: [{ detail: 'One request fits one option.' }],
    });
    expect(option((await read(planId)).items)).toHaveLength(before.length);
  });

  it('refuses to regenerate an option past the next one, leaving no gap', async () => {
    // Meal 2 (snack) holds options 1 and 2 here; remove option 2, then option 3 would leave a gap.
    await patch(tokenCoach, planId, [{ op: 'remove-option', mealIndex: 2, option: 2 }]);
    const res = await call(tokenCoach, `/v1/meal-plans/${planId}/days/3/meals/2/regenerate`, {});
    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({ code: 'OPTION_GAP' });
    expect(optionsOf((await read(planId)).items, 2)).toEqual([1]);
  });

  it('takes the option numbers a plan can hold, 1 to 7, and no others', async () => {
    const [item] = (await read(planId)).items;
    if (!item) throw new Error('no item');
    for (const op of [
      { op: 'add', day: 8, mealIndex: 0, mealSlot: 'breakfast', foodId, portionGrams: 50 },
      { op: 'apply-day-to-week', day: 4 },
      { op: 'remove-option', mealIndex: 0, option: 8 },
      { op: 'fit-amounts', mealIndex: 0, option: 8 },
      { op: 'add-option', mealIndex: 9 },
    ]) {
      expect((await patch(tokenCoach, planId, [op])).status, JSON.stringify(op)).toBe(422);
    }
    const regen = await call(tokenCoach, `/v1/meal-plans/${planId}/days/8/meals/0/regenerate`, {});
    expect(regen.status).toBe(422);
    const held = await patch(tokenCoach, planId, [
      { op: 'remove-option', mealIndex: 0, option: 7 },
    ]);
    expect(await held.json()).toMatchObject({ code: 'OPTION_NOT_FOUND' });
  });

  it("answers another coach's and another organization's plan 404 to every option edit, as a missing one", async () => {
    const missing = crypto.randomUUID();
    for (const ops of [
      [{ op: 'add-option', mealIndex: 0 }],
      [{ op: 'remove-option', mealIndex: 0, option: 1 }],
      [{ op: 'fit-amounts', mealIndex: 0, option: 1 }],
    ]) {
      for (const token of [tokenOtherCoach, tokenOtherOrg]) {
        const res = await patch(token, planId, ops);
        expect(res.status).toBe(404);
        expect(await problemOf(res)).toEqual(await problemOf(await patch(token, missing, ops)));
      }
    }
    expect(optionsOf((await read(planId)).items, 0)).toEqual([1, 2]);
  });
});

describe('POST /v1/meal-plans/{id}/check, and shown on the save', () => {
  type Plan = ReturnType<typeof planWithItems.parse>;
  let clientId = '';
  const read = async (id: string) =>
    planWithItems.parse(await okJson(await call(tokenCoach, `/v1/meal-plans/${id}`)));
  const newDraft = async () => {
    clientId = await addAssignedClient('Checked plan', seeded.outletId, seeded.coachId);
    return read(await addPlan({ clientId, version: 1 }, { days: [1, 2], mealCount: 3 }));
  };
  const check = (id: string, body: object, token = tokenCoach) =>
    call(token, `/v1/meal-plans/${id}/check`, body);
  const save = (id: string, body: object) =>
    app.request(`/v1/meal-plans/${id}`, {
      method: 'PATCH',
      headers: { authorization: `Bearer ${tokenCoach}`, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  const shownOf = ({ items }: Plan) =>
    items.map(({ id, foodId: food, portionGrams }) => ({ id, foodId: food, portionGrams }));
  const itemAt = (plan: Plan, at: number) => {
    const item = plan.items[at];
    if (!item) throw new Error('no item');
    return item;
  };
  const add = (food: string, day = 1) => ({
    op: 'add',
    day,
    mealIndex: 0,
    mealSlot: 'breakfast',
    foodId: food,
    portionGrams: 50,
  });
  const setAmount = (itemId: string, portionGrams = 120) => ({
    op: 'set-portion',
    itemId,
    portionGrams,
  });
  const withoutIds = (items: Plan['items']) => items.map(({ id: _id, ...item }) => item);

  it('answers the plan, energy and range that the save and the reads after it give', async () => {
    const draft = await newDraft();
    const body = {
      ops: [
        setAmount(itemAt(draft, 0).id),
        { op: 'swap', itemId: itemAt(draft, 1).id, foodId: otherFoodId },
        { op: 'remove', itemId: itemAt(draft, 2).id },
        add(otherFoodId),
        add(foodId, 3),
        { op: 'remove-option', mealIndex: 0, option: 2 },
      ],
      shown: shownOf(draft),
    };
    const answer = (await okJson(await check(draft.plan.id, body))) as object;
    const checked = planCheckResponse.strict().parse(answer);
    expect(checked).toEqual(answer);
    expect(await read(draft.plan.id)).toEqual(draft);

    await okJson(await save(draft.plan.id, body));
    const saved = await read(draft.plan.id);
    expect(checked.plan).toEqual(saved.plan);
    expect(withoutIds(checked.items)).toEqual(withoutIds(saved.items));
    expect(checked.drift).toEqual(await okJson(await call(tokenCoach, driftUrl(draft.plan.id))));
  });

  it('takes an added food by its energy, in the check and the save, as a swap would', async () => {
    const first = await newDraft();
    const second = await newDraft();
    const { portionGrams: _grams, ...byEnergy } = add(otherFoodId);
    const last = (plan: { items: Plan['items'] }) => {
      const item = plan.items.filter((i) => i.mealIndex === 0 && i.day === 1).at(-1);
      if (!item) throw new Error('no item');
      const { foodId: food, portionGrams, unit, amount, macros } = item;
      return { food, portionGrams, unit, amount, macros };
    };
    const saved = planWithItems.parse(
      await okJson(await save(first.plan.id, { ops: [{ ...add(foodId), portionGrams: 3000 }] })),
    );
    const source = saved.items.filter((i) => i.mealIndex === 0 && i.day === 1).at(-1);
    if (!source) throw new Error('nothing added');
    await okJson(
      await save(first.plan.id, {
        ops: [{ op: 'swap', itemId: source.id, foodId: otherFoodId }],
      }),
    );
    const expected = last(await read(first.plan.id));

    const body = { ops: [{ ...byEnergy, kcal: source.macros.kcal }], shown: shownOf(second) };
    const checked = planCheckResponse.parse(await okJson(await check(second.plan.id, body)));
    expect(last(checked)).toEqual(expected);
    await okJson(await save(second.plan.id, body));
    expect(last(await read(second.plan.id))).toEqual(expected);
  });

  it.each([
    ['both an amount and an energy', { portionGrams: 50, kcal: 100 }],
    ['neither an amount nor an energy', {}],
    ['an energy below zero', { kcal: -1 }],
    ['more energy than the largest amount can hold', { kcal: 27_001 }],
  ])('refuses an added food with %s, in the check and the save', async (_name, size) => {
    const draft = await newDraft();
    const { portionGrams: _grams, ...food } = add(foodId);
    const body = { ops: [{ ...food, ...size }] };
    for (const res of [await check(draft.plan.id, body), await save(draft.plan.id, body)]) {
      expect(res.status).toBe(422);
      expect(await res.json()).toMatchObject({ code: 'VALIDATION_FAILED' });
    }
    expect(await read(draft.plan.id)).toEqual(draft);
  });

  it('refuses what the save refuses, in the same words, and names the food', async () => {
    const draft = await newDraft();
    const [milk] = await db
      .select({ id: s.foods.id })
      .from(s.foods)
      .where(sql`'milk' = any(${s.foods.allergenTags})`)
      .limit(1);
    const [meat] = await db
      .select({ id: s.foods.id })
      .from(s.foods)
      .where(
        sql`${s.foods.dietaryFlags}->>'vegetarian' is distinct from 'true'
        and ${s.foods.allergenTags} = '{}'`,
      )
      .limit(1);
    if (!milk || !meat) throw new Error('seed misses a food');
    const rules = await app.request(`/v1/clients/${clientId}/dietary-profile`, {
      method: 'PUT',
      headers: { authorization: `Bearer ${tokenCoach}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        restrictions: [
          { type: 'ALLERGY_SEVERE', code: 'allergen:milk' },
          { type: 'RELIGIOUS', code: 'religious:vegetarian' },
        ],
      }),
    });
    expect(rules.status).toBe(200);
    const gone = crypto.randomUUID();
    const page = shownOf(draft);
    const removeOption = (option: number) => ({ op: 'remove-option', mealIndex: 0, option });
    const everyFoodOut = draft.items
      .filter((i) => i.mealIndex === 0)
      .map(({ id }) => ({ op: 'remove', itemId: id }));
    const cases: [object, number, object][] = [
      [
        { ops: [add(milk.id)] },
        422,
        { code: 'ALLERGEN_CONFLICT', detail: `allergen=milk, foodId=${milk.id}` },
      ],
      [
        { ops: [{ op: 'swap', itemId: itemAt(draft, 0).id, foodId: meat.id }] },
        422,
        { code: 'FOOD_RULE_CONFLICT', detail: `rule=vegetarian, foodId=${meat.id}` },
      ],
      [{ ops: [add(gone)] }, 422, { code: 'FOOD_NOT_FOUND' }],
      [{ ops: [setAmount(gone)] }, 422, { code: 'ITEM_NOT_FOUND' }],
      [{ ops: [removeOption(3)] }, 422, { code: 'OPTION_NOT_FOUND' }],
      [{ ops: [removeOption(2), removeOption(1)] }, 422, { code: 'LAST_OPTION' }],
      [{ ops: everyFoodOut }, 422, { code: 'LAST_OPTION' }],
      [{ ops: [add(foodId, 4)] }, 422, { code: 'OPTION_GAP' }],
      [
        { ops: [setAmount(itemAt(draft, 0).id)], shown: page.slice(1) },
        409,
        { code: 'PLAN_CHANGED' },
      ],
    ];
    for (const [body, status, problem] of cases) {
      const checked = await check(draft.plan.id, body);
      const saved = await save(draft.plan.id, body);
      expect([checked.status, saved.status], JSON.stringify(problem)).toEqual([status, status]);
      const refusal = await problemOf(checked);
      expect(refusal).toMatchObject(problem);
      expect(await problemOf(saved)).toEqual(refusal);
    }
    expect(await read(draft.plan.id)).toEqual(draft);
  });

  it.each([
    ['add-option', { op: 'add-option', mealIndex: 0 }],
    ['fit-amounts', { op: 'fit-amounts', mealIndex: 0, option: 1 }],
    ['set-title', { op: 'set-title', title: 'Checked' }],
    ['apply-day-to-week', { op: 'apply-day-to-week', day: 1 }],
    ['override-macros', { op: 'override-macros', itemId: crypto.randomUUID(), macros: ON_TARGET }],
  ])('does not check %s', async (op, change) => {
    const draft = await newDraft();
    const body = { ops: [setAmount(itemAt(draft, 0).id), change] };
    const res = await check(draft.plan.id, body);
    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({ code: 'CHECK_NOT_SUPPORTED', detail: `op=${op}` });
    expect(await read(draft.plan.id)).toEqual(draft);
  });

  it('refuses a published plan', async () => {
    const draft = await newDraft();
    await db
      .update(s.mealPlans)
      .set({ status: 'PUBLISHED' })
      .where(eq(s.mealPlans.id, draft.plan.id));
    const res = await check(draft.plan.id, { ops: [add(foodId)] });
    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({ code: 'PLAN_NOT_EDITABLE' });
  });

  it('answers 404 without plan.edit, though plan.read still reads the plan', async () => {
    const draft = await newDraft();
    denied.add('plan.edit');
    try {
      expect((await check(draft.plan.id, { ops: [add(foodId)] })).status).toBe(404);
      expect((await call(tokenCoach, `/v1/meal-plans/${draft.plan.id}`)).status).toBe(200);
    } finally {
      denied.delete('plan.edit');
    }
  });

  it.each([
    ['an amount', (plan: Plan) => save(plan.plan.id, bodyOf(plan, setAmount(itemAt(plan, 0).id)))],
    ['a check', (plan: Plan) => check(plan.plan.id, bodyOf(plan, setAmount(itemAt(plan, 0).id)))],
    [
      'an added option',
      (plan: Plan) => save(plan.plan.id, bodyOf(plan, { op: 'add-option', mealIndex: 0 })),
    ],
  ])('refuses %s when another meal changed just before it ran', async (_name, change) => {
    const draft = await newDraft();
    let start: () => void = () => undefined;
    const started = new Promise<void>((resolve) => {
      start = resolve;
    });
    let release: () => void = () => undefined;
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    const original = db.transaction.bind(db);
    const spy = vi.spyOn(db, 'transaction').mockImplementationOnce(async (run, config) => {
      start();
      await released;
      return original(run, config);
    });
    const held = change(draft);
    await started;
    await okJson(await save(draft.plan.id, { ops: [setAmount(itemAt(draft, 1).id)] }));
    const after = await read(draft.plan.id);
    release();
    const res = await held;
    spy.mockRestore();
    expect(res.status, await res.clone().text()).toBe(409);
    expect(await res.json()).toMatchObject({ code: 'PLAN_CHANGED' });
    expect(await read(draft.plan.id)).toEqual(after);
  });

  const bodyOf = (plan: Plan, op: object) => ({ ops: [op], shown: shownOf(plan) });
});

describe('POST /v1/meal-plans/{id}/regenerate (new meals for the whole draft, O497)', () => {
  type Plan = ReturnType<typeof planWithItems.parse>;
  const send = (method: string, url: string, body: unknown, token = tokenCoach) =>
    app.request(url, {
      method,
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  const replace = (plan: Plan, extra: object = {}, token = tokenCoach) =>
    send(
      'POST',
      `/v1/meal-plans/${plan.plan.id}/regenerate`,
      { generationId: plan.plan.generationId, ...extra },
      token,
    );
  const read = async (id: string) =>
    planWithItems.parse(await okJson(await call(tokenCoach, `/v1/meal-plans/${id}`)));
  const edit = (plan: Plan, ops: unknown[]) =>
    send('PATCH', `/v1/meal-plans/${plan.plan.id}`, { ops });
  const succeeded = async (plan: Plan) =>
    (
      await db
        .select({ id: s.planGenerations.id })
        .from(s.planGenerations)
        .where(
          and(
            eq(s.planGenerations.clientId, plan.plan.clientId),
            eq(s.planGenerations.status, 'SUCCEEDED'),
          ),
        )
    ).length;
  const expectRefused = async (res: Response, status: number, code: string) => {
    expect(res.status, await res.clone().text()).toBe(status);
    expect(await res.json()).toMatchObject({ code });
  };

  const expectRulesChanged = async (res: Response) => {
    expect(res.status, await res.clone().text()).toBe(409);
    expect(await res.json()).toMatchObject({
      code: 'FOOD_RULES_CHANGED',
      title: "The client's food rules changed while the plan was being made. Try again",
    });
  };

  const newDraft = async (medicalFlags?: { pregnant: boolean }): Promise<Plan> => {
    const clientId = await addAssignedClient('New meals', seeded.outletId, seeded.coachId);
    await db
      .update(s.clients)
      .set({
        heightCm: 165,
        activityLevel: 1.55,
        dob: '1990-01-01',
        ...(medicalFlags ? { medicalFlags } : {}),
      })
      .where(eq(s.clients.id, clientId));
    await db.insert(s.clientGoals).values({
      clientId,
      outletId: seeded.outletId,
      preset: 'MAINTAIN',
      rate: 'STANDARD',
      startDate: '2026-10-01',
      startWeightKg: 65,
      expectedWeeklyDeltaKg: 0,
    });
    const made = (await okJson(
      await call(tokenCoach, `${versionsUrl(clientId)}/generate`, {
        mealCount: 4,
        title: 'Cut phase',
        ...(medicalFlags ? { override: { reason: 'Cleared by a doctor' } } : {}),
      }),
    )) as { plan: { id: string } };
    return read(made.plan.id);
  };

  const signal = () => {
    let fire: () => void = () => undefined;
    const fired = new Promise<void>((resolve) => {
      fire = resolve;
    });
    return { fired, fire: () => fire() };
  };
  const holdNextTransaction = () => {
    const started = signal();
    const gate = signal();
    const original = db.transaction.bind(db);
    const spy = vi.spyOn(db, 'transaction').mockImplementationOnce(async (run, config) => {
      started.fire();
      await gate.fired;
      return original(run, config);
    });
    return {
      started: started.fired,
      release: () => {
        gate.fire();
        spy.mockRestore();
      },
    };
  };

  it('Given a draft the coach edited, When its meals are replaced, Then the same draft holds new meals with its targets, name and rules', async () => {
    const draft = await newDraft();
    const [item] = draft.items;
    if (!item) throw new Error('no item');
    await okJson(await edit(draft, [{ op: 'set-portion', itemId: item.id, portionGrams: 777 }]));
    await okJson(await edit(draft, [{ op: 'remove-option', mealIndex: 1, option: 2 }]));

    const replaced = planWithItems.parse(await okJson(await replace(draft)));

    expect(replaced.plan).toMatchObject({
      id: draft.plan.id,
      version: draft.plan.version,
      title: 'Cut phase',
      status: 'DRAFT',
      targets: draft.plan.targets,
      mealCount: 4,
    });
    expect(replaced.plan.generationId).not.toBe(draft.plan.generationId);
    expect(replaced.items.some((i) => i.portionGrams === 777)).toBe(false);
    const oldIds = new Set(draft.items.map((i) => i.id));
    expect(replaced.items.some((i) => oldIds.has(i.id))).toBe(false);
    for (const { mealIndex } of replaced.meals) {
      const options = replaced.items.filter((i) => i.mealIndex === mealIndex).map((i) => i.day);
      expect([...new Set(options)].sort()).toEqual([1, 2]);
    }
    expect(await versionsOf(draft.plan.clientId)).toHaveLength(1);
    expect(await succeeded(draft)).toBe(2);
    expect(await read(draft.plan.id)).toEqual(replaced);
    const audit = await db
      .select({ before: s.auditLog.before, after: s.auditLog.after })
      .from(s.auditLog)
      .where(
        and(eq(s.auditLog.resourceId, draft.plan.id), eq(s.auditLog.action, 'plan.replace_meals')),
      );
    expect(audit).toEqual([
      {
        before: { generationId: draft.plan.generationId },
        after: { generationId: replaced.plan.generationId },
      },
    ]);
  });

  it('Given the draft holds other foods or amounts than the ones shown, When new meals are asked for, Then nothing is replaced', async () => {
    const draft = await newDraft();
    const shownOf = (plan: Plan) => ({
      shown: plan.items.map(({ id, foodId, portionGrams }) => ({ id, foodId, portionGrams })),
    });
    const [item] = draft.items;
    if (!item) throw new Error('no item');
    await okJson(await edit(draft, [{ op: 'set-portion', itemId: item.id, portionGrams: 777 }]));
    const resized = await read(draft.plan.id);
    await expectRefused(await replace(draft, shownOf(draft)), 409, 'PLAN_CHANGED');
    await okJson(await edit(draft, [{ op: 'remove-option', mealIndex: 1, option: 2 }]));
    const edited = await read(draft.plan.id);
    await expectRefused(await replace(draft, shownOf(resized)), 409, 'PLAN_CHANGED');
    expect(await read(draft.plan.id)).toEqual(edited);
    expect(await succeeded(draft)).toBe(1);

    const replaced = planWithItems.parse(await okJson(await replace(draft, shownOf(edited))));
    expect(await okJson(await replace(draft, shownOf(edited)))).toEqual(replaced);
  });

  it('keeps what the draft was made from', async () => {
    const draft = await newDraft();
    const generationId = draft.plan.generationId ?? '';
    const [before] = await db
      .select({ inputs: s.planGenerations.inputs })
      .from(s.planGenerations)
      .where(eq(s.planGenerations.id, generationId));
    await db
      .update(s.clientGoals)
      .set({ preset: 'GAIN' })
      .where(eq(s.clientGoals.clientId, draft.plan.clientId));

    const replaced = planWithItems.parse(await okJson(await replace(draft)));

    const [after] = await db
      .select({ inputs: s.planGenerations.inputs })
      .from(s.planGenerations)
      .where(eq(s.planGenerations.id, replaced.plan.generationId ?? ''));
    expect(after?.inputs).toEqual(before?.inputs);
    expect(after?.inputs).toMatchObject({ preset: 'MAINTAIN' });
  });

  it("uses the client's rules as they are now", async () => {
    const draft = await newDraft();
    await okJson(
      await send('PUT', `/v1/clients/${draft.plan.clientId}/dietary-profile`, {
        restrictions: [
          { type: 'ALLERGY_SEVERE', code: 'allergen:egg' },
          { type: 'ALLERGY_SEVERE', code: 'allergen:milk' },
        ],
      }),
    );
    const replaced = planWithItems.parse(await okJson(await replace(draft)));
    const foods = await db.select({ id: s.foods.id, tags: s.foods.allergenTags }).from(s.foods);
    const tagsOf = new Map(foods.map((f) => [f.id, f.tags]));
    for (const item of replaced.items) {
      expect(tagsOf.get(item.foodId)).not.toEqual(expect.arrayContaining(['egg']));
      expect(tagsOf.get(item.foodId)).not.toEqual(expect.arrayContaining(['milk']));
    }
  });

  it('answers a repeat with the meals the first one made, and counts one generation', async () => {
    const draft = await newDraft();
    const first = planWithItems.parse(await okJson(await replace(draft)));
    const repeat = planWithItems.parse(await okJson(await replace(draft)));
    expect(repeat).toEqual(first);
    expect(await succeeded(draft)).toBe(2);
  });

  it('replaces the meals once when the same request arrives twice at the same time', async () => {
    const draft = await newDraft();
    const hold = holdNextTransaction();
    const held = replace(draft);
    await hold.started;
    const winner = planWithItems.parse(await okJson(await replace(draft)));
    hold.release();
    expect(planWithItems.parse(await okJson(await held))).toEqual(winner);
    expect(await read(draft.plan.id)).toEqual(winner);
    expect(await succeeded(draft)).toBe(2);
  });

  it('refuses a request made from meals that are no longer there', async () => {
    const draft = await newDraft();
    const second = planWithItems.parse(await okJson(await replace(draft)));
    const third = planWithItems.parse(await okJson(await replace(second)));
    await expectRefused(await replace(draft), 409, 'PLAN_CHANGED');
    expect(await read(draft.plan.id)).toEqual(third);
  });

  it('keeps an edit made while the new meals were being made', async () => {
    const draft = await newDraft();
    const [item] = draft.items;
    if (!item) throw new Error('no item');
    const hold = holdNextTransaction();
    const held = replace(draft);
    await hold.started;
    const amount = item.portionGrams + 1;
    await okJson(await edit(draft, [{ op: 'set-portion', itemId: item.id, portionGrams: amount }]));
    hold.release();
    await expectRefused(await held, 409, 'PLAN_CHANGED');
    const after = await read(draft.plan.id);
    expect(after.items.find((i) => i.id === item.id)?.portionGrams).toBe(amount);
    expect(after.items).toHaveLength(draft.items.length);
    expect(await succeeded(draft)).toBe(1);
  });

  it('leaves a plan published meanwhile as it was published', async () => {
    const draft = await newDraft();
    const hold = holdNextTransaction();
    const held = replace(draft);
    await hold.started;
    await okJson(
      await call(tokenCoach, `/v1/meal-plans/${draft.plan.id}/publish`, {
        reviewed: true,
        acknowledgeDrift: true,
      }),
    );
    hold.release();
    await expectRefused(await held, 422, 'PLAN_NOT_EDITABLE');
    const after = await read(draft.plan.id);
    expect(after.plan.status).toBe('PUBLISHED');
    expect(after.items).toEqual(draft.items);
    expect(await succeeded(draft)).toBe(1);
  });

  const changes: [string, (plan: Plan) => Response | Promise<Response>][] = [
    [
      'an added food',
      (plan: Plan) =>
        edit(plan, [
          { op: 'add', day: 1, mealIndex: 0, mealSlot: 'breakfast', foodId, portionGrams: 50 },
        ]),
    ],
    [
      'a changed amount',
      (plan: Plan) =>
        edit(plan, [{ op: 'set-portion', itemId: plan.items[0]?.id, portionGrams: 50 }]),
    ],
    ['an added option', (plan: Plan) => edit(plan, [{ op: 'add-option', mealIndex: 0 }])],
    [
      'one new meal',
      (plan: Plan) =>
        call(tokenCoach, `/v1/meal-plans/${plan.plan.id}/days/1/meals/0/regenerate`, {}),
    ],
  ];

  it.each(changes)('refuses %s that was started on the old meals', async (_name, change) => {
    const draft = await newDraft();
    const hold = holdNextTransaction();
    const held = change(draft);
    await hold.started;
    const replaced = planWithItems.parse(await okJson(await replace(draft)));
    hold.release();
    await expectRefused(await held, 409, 'PLAN_CHANGED');
    expect(await read(draft.plan.id)).toEqual(replaced);
  });

  const firstItem = (plan: Plan) => {
    const [item] = plan.items;
    if (!item) throw new Error('no item');
    return item;
  };
  const removeOption = (option: number) => (plan: Plan) =>
    edit(plan, [{ op: 'remove-option', mealIndex: 0, option }]);
  const newAmount = (plan: Plan) => {
    const { id, portionGrams } = firstItem(plan);
    return edit(plan, [{ op: 'set-portion', itemId: id, portionGrams: portionGrams + 1 }]);
  };
  const swap = (plan: Plan) => {
    const item = firstItem(plan);
    const to = item.foodId === foodId ? otherFoodId : foodId;
    return edit(plan, [{ op: 'swap', itemId: item.id, foodId: to }]);
  };
  const removeItem = (plan: Plan) => edit(plan, [{ op: 'remove', itemId: firstItem(plan).id }]);
  const setMacros = (plan: Plan) =>
    edit(plan, [{ op: 'override-macros', itemId: firstItem(plan).id, macros: ON_TARGET }]);
  const copyOption = (plan: Plan) => edit(plan, [{ op: 'apply-day-to-week', day: 1 }]);
  const addFood = (day: number) => (plan: Plan) =>
    edit(plan, [{ op: 'add', day, mealIndex: 0, mealSlot: 'breakfast', foodId, portionGrams: 50 }]);
  const newMeal = (plan: Plan) =>
    call(tokenCoach, `/v1/meal-plans/${plan.plan.id}/days/1/meals/0/regenerate`, {});
  const addOption = (plan: Plan) => edit(plan, [{ op: 'add-option', mealIndex: 0 }]);

  it.each([
    ['an amount', 'a swap of that food', newAmount, swap],
    ['an amount', 'the removal of that food', newAmount, removeItem],
    ['a swap', 'a new amount', swap, newAmount],
    ['own figures', 'a new amount', setMacros, newAmount],
    ['a removal', 'a swap of that food', removeItem, swap],
    ['a copied option', 'a swap in that option', copyOption, swap],
    ['a removed option', 'the removal of the other option', removeOption(1), removeOption(2)],
    ['a removed option', 'the same request', removeOption(1), removeOption(1)],
    ['a removed option', 'a swap in that option', removeOption(1), swap],
    ['an added food', 'the removal of an option', addFood(2), removeOption(1)],
    ['an added option', 'the removal of an option', addOption, removeOption(1)],
    ['one new meal', 'the removal of an option', newMeal, removeOption(2)],
    ['one new meal', 'a swap in that option', newMeal, swap],
  ])('refuses %s made before %s', async (_name, _meanwhile, change, landed) => {
    const draft = await newDraft();
    const hold = holdNextTransaction();
    const held = change(draft);
    await hold.started;
    await okJson(await landed(draft));
    const after = await read(draft.plan.id);
    hold.release();
    await expectRefused(await held, 409, 'PLAN_CHANGED');
    expect(await read(draft.plan.id)).toEqual(after);
  });

  const shownOf = (plan: Plan, option: number) =>
    plan.items
      .filter((i) => i.mealIndex === 0 && i.day === option)
      .map(({ id, foodId: food }) => ({ id, foodId: food }));
  const addShown = (day: number, shown: unknown) => (plan: Plan) =>
    edit(plan, [
      { op: 'add', day, mealIndex: 0, mealSlot: 'breakfast', foodId, portionGrams: 50, shown },
    ]);
  const removeShown = (option: number, shown: unknown) => (plan: Plan) =>
    edit(plan, [{ op: 'remove-option', mealIndex: 0, option, shown }]);
  const newMealShown = (day: number, shown: unknown) => (plan: Plan) =>
    call(tokenCoach, `/v1/meal-plans/${plan.plan.id}/days/${day}/meals/0/regenerate`, { shown });
  const shownEdits = [
    ['an added food', addShown],
    ['the removal of an option', removeShown],
    ['one new meal', newMealShown],
  ] as const;

  it.each(shownEdits)('refuses %s from a page that shows an old option', async (_name, change) => {
    const draft = await newDraft();
    await okJson(await addOption(draft));
    const page = await read(draft.plan.id);
    await okJson(await removeOption(1)(page));
    const before = await read(draft.plan.id);

    await expectRefused(await change(1, shownOf(page, 1))(page), 409, 'PLAN_CHANGED');
    await expectRefused(await change(3, shownOf(page, 3))(page), 409, 'PLAN_CHANGED');
    expect(await read(draft.plan.id)).toEqual(before);
  });

  it.each(shownEdits)(
    'takes %s from a page that shows the option as it is',
    async (_name, change) => {
      const draft = await newDraft();
      await okJson(await change(1, shownOf(draft, 1).reverse())(draft));
      expect((await read(draft.plan.id)).items).not.toEqual(draft.items);
    },
  );

  it('refuses one new meal when its option changed while the meal was made', async () => {
    const draft = await newDraft();
    const hold = holdNextTransaction();
    const held = newMealShown(1, shownOf(draft, 1))(draft);
    await hold.started;
    await okJson(await swap(draft));
    const after = await read(draft.plan.id);
    hold.release();
    await expectRefused(await held, 409, 'PLAN_CHANGED');
    expect(await read(draft.plan.id)).toEqual(after);
  });

  it('takes an added food after an amount changed in the same option', async () => {
    const draft = await newDraft();
    await okJson(await newAmount(draft));
    await okJson(await addShown(1, shownOf(draft, 1))(draft));
    expect((await read(draft.plan.id)).items).toHaveLength(draft.items.length + 1);
  });

  it('adds several foods to one option in one request', async () => {
    const draft = await newDraft();
    const op = { op: 'add', day: 3, mealIndex: 0, mealSlot: 'breakfast', portionGrams: 50 };
    await okJson(
      await edit(draft, [
        { ...op, foodId, shown: [] },
        { ...op, foodId: otherFoodId, shown: [] },
      ]),
    );
    expect(shownOf(await read(draft.plan.id), 3)).toHaveLength(2);
  });

  it.each([
    ['an added food', addShown],
    ['one new meal', newMealShown],
  ] as const)('starts a new option once with %s from two pages', async (_name, change) => {
    const draft = await newDraft();
    await okJson(await change(3, [])(draft));
    const after = await read(draft.plan.id);
    await expectRefused(await change(3, [])(draft), 409, 'PLAN_CHANGED');
    expect(await read(draft.plan.id)).toEqual(after);
  });

  it.each([
    ['no body', {}, undefined],
    ['an empty body', { 'content-type': 'application/json' }, '{}'],
  ])('makes one new meal with %s, as the released app asks for it', async (_name, type, body) => {
    const draft = await newDraft();
    const res = await app.request(`/v1/meal-plans/${draft.plan.id}/days/1/meals/0/regenerate`, {
      method: 'POST',
      headers: { authorization: `Bearer ${tokenCoach}`, ...type },
      ...(body === undefined ? {} : { body }),
    });
    await okJson(res);
  });

  it.each([
    ['nothing, called JSON', { 'content-type': 'application/json' }, '', 400, 'MALFORMED_BODY'],
    ['text', { 'content-type': 'text/plain' }, 'x', 415, 'UNSUPPORTED_MEDIA_TYPE'],
  ])(
    'tells a caller who sends %s for a new meal what is wrong',
    async (_n, type, body, status, code) => {
      const draft = await newDraft();
      const res = await app.request(`/v1/meal-plans/${draft.plan.id}/days/1/meals/0/regenerate`, {
        method: 'POST',
        headers: { authorization: `Bearer ${tokenCoach}`, ...type },
        body,
      });
      await expectRefused(res, status, code);
      expect(await read(draft.plan.id)).toEqual(draft);
    },
  );

  it('removes one option of three when the same request arrives twice at the same time', async () => {
    const draft = await newDraft();
    await okJson(await addOption(draft));
    const hold = holdNextTransaction();
    const held = removeOption(2)(draft);
    await hold.started;
    await okJson(await removeOption(2)(draft));
    hold.release();
    await expectRefused(await held, 409, 'PLAN_CHANGED');
    const options = (await read(draft.plan.id)).items
      .filter((i) => i.mealIndex === 0)
      .map((i) => i.day);
    expect([...new Set(options)]).toEqual([1, 2]);
  });

  it('keeps two changes to different foods that arrive at the same time', async () => {
    const draft = await newDraft();
    const [first, second] = draft.items;
    if (!first || !second) throw new Error('no items');
    const hold = holdNextTransaction();
    const held = newAmount(draft);
    await hold.started;
    const amount = second.portionGrams + 1;
    await okJson(
      await edit(draft, [{ op: 'set-portion', itemId: second.id, portionGrams: amount }]),
    );
    hold.release();
    await okJson(await held);
    const { items } = await read(draft.plan.id);
    expect(items.find((i) => i.id === first.id)?.portionGrams).toBe(first.portionGrams + 1);
    expect(items.find((i) => i.id === second.id)?.portionGrams).toBe(amount);
  });

  const publish = (plan: Plan) =>
    call(tokenCoach, `/v1/meal-plans/${plan.plan.id}/publish`, {
      reviewed: true,
      acknowledgeDrift: true,
    });
  const discard = (plan: Plan) => send('DELETE', `/v1/meal-plans/${plan.plan.id}`, undefined);
  const saveRules = (plan: Plan, code: string) =>
    send('PUT', `/v1/clients/${plan.plan.clientId}/dietary-profile`, {
      restrictions: [{ type: code.startsWith('allergen:') ? 'ALLERGY_SEVERE' : 'RELIGIOUS', code }],
    });

  describe.each([
    ['published', publish, 'PUBLISHED'],
    ['discarded', discard, 'ARCHIVED'],
  ] as const)('on a plan %s meanwhile', (_end, finish, status) => {
    it.each([
      ...changes,
      ['a new name', (plan: Plan) => edit(plan, [{ op: 'set-title', title: 'Late' }])] as const,
      ['new meals', (plan: Plan) => replace(plan)] as const,
    ])('refuses %s', async (_name, change) => {
      const draft = await newDraft();
      const hold = holdNextTransaction();
      const held = change(draft);
      await hold.started;
      expect((await finish(draft)).ok).toBe(true);
      hold.release();
      await expectRefused(await held, 422, 'PLAN_NOT_EDITABLE');
      const after = await read(draft.plan.id);
      expect(after.plan).toMatchObject({ status, title: draft.plan.title });
      expect(after.items).toEqual(draft.items);
    });
  });

  it.each(
    (['allergen:egg', 'religious:vegetarian'] as const).flatMap((code) =>
      (
        [
          ['new meals', (plan: Plan) => replace(plan)],
          [
            'one new meal',
            (plan: Plan) =>
              call(tokenCoach, `/v1/meal-plans/${plan.plan.id}/days/1/meals/0/regenerate`, {}),
          ],
          ['an added option', (plan: Plan) => edit(plan, [{ op: 'add-option', mealIndex: 0 }])],
        ] as const
      ).map(([name, change]) => [name, code, change] as const),
    ),
  )('refuses %s made before %s was saved', async (_name, code, change) => {
    const draft = await newDraft();
    const hold = holdNextTransaction();
    const held = change(draft);
    await hold.started;
    await okJson(await saveRules(draft, code));
    hold.release();
    await expectRulesChanged(await held);
    expect((await read(draft.plan.id)).items).toEqual(draft.items);
  });

  describe.each([
    [
      'a new plan',
      (plan: Plan) =>
        call(tokenCoach, `${versionsUrl(plan.plan.clientId)}/generate`, {
          idempotencyKey: `rules-${plan.plan.id}`,
        }),
    ],
    [
      "a check-in's adjustment",
      async (plan: Plan) => {
        const [goal] = await db
          .select({ id: s.clientGoals.id })
          .from(s.clientGoals)
          .where(eq(s.clientGoals.clientId, plan.plan.clientId));
        if (!goal) throw new Error('no goal');
        const [checkIn] = await db
          .insert(s.checkIns)
          .values({
            goalId: goal.id,
            clientId: plan.plan.clientId,
            outletId: seeded.outletId,
            scheduledFor: '2026-10-15',
            status: 'COMPLETED',
            engineOutput: { type: 'ADJUST_TARGETS', newTargets: plan.plan.targets },
          })
          .returning({ id: s.checkIns.id });
        if (!checkIn) throw new Error('check-in insert failed');
        return call(tokenCoach, `/v1/check-ins/${checkIn.id}/apply`, {});
      },
    ],
  ] as const)('%s', (_name, make) => {
    it.each(['allergen:egg', 'religious:vegetarian'])(
      'is refused when %s was saved while it was made, and is made on the next try',
      async (code) => {
        const draft = await newDraft();
        const versions = await versionsOf(draft.plan.clientId);
        const hold = holdNextTransaction();
        const held = make(draft);
        await hold.started;
        await okJson(await saveRules(draft, code));
        hold.release();
        await expectRulesChanged(await held);
        expect(await versionsOf(draft.plan.clientId)).toEqual(versions);
        expect(await succeeded(draft)).toBe(1);
        const generations = await db
          .select({ status: s.planGenerations.status })
          .from(s.planGenerations)
          .where(eq(s.planGenerations.clientId, draft.plan.clientId));
        expect(generations.map((row) => row.status).sort()).toEqual(['FAILED', 'SUCCEEDED']);

        await okJson(await make(draft));
        expect(await versionsOf(draft.plan.clientId)).toHaveLength(versions.length + 1);
      },
    );
  });

  it('counts only the edits made to the meals that are published', async () => {
    const signalOf = async (plan: Plan) => {
      await okJson(await publish(plan));
      const [row] = await db
        .select({ after: s.auditLog.after })
        .from(s.auditLog)
        .where(and(eq(s.auditLog.resourceId, plan.plan.id), eq(s.auditLog.action, 'plan.publish')));
      return row?.after?.publishSignal;
    };
    const editFirst = async (plan: Plan) => okJson(await newAmount(plan));

    const untouched = await newDraft();
    await editFirst(untouched);
    await okJson(await replace(untouched));
    expect(await signalOf(untouched)).toBe('PUBLISH_UNCHANGED');

    const edited = await newDraft();
    await editFirst(planWithItems.parse(await okJson(await replace(edited))));
    expect(await signalOf(edited)).toBe('EDITED');
  });

  it.each(['plan.generate', 'plan.edit'])('answers 404 without %s', async (action) => {
    const draft = await newDraft();
    denied.add(action);
    try {
      await expectRefused(await replace(draft), 404, 'NOT_FOUND');
    } finally {
      denied.delete(action);
    }
    expect((await read(draft.plan.id)).items).toEqual(draft.items);
  });

  it('keeps the old meals when new ones cannot be made', async () => {
    const draft = await newDraft();
    const targets = { ...draft.plan.targets, kcal: 90, proteinG: 200 };
    await db.update(s.mealPlans).set({ targets }).where(eq(s.mealPlans.id, draft.plan.id));
    await expectRefused(await replace(draft), 422, 'SOLVER_FAILED');
    const after = await read(draft.plan.id);
    expect(after.items).toEqual(draft.items);
    expect(after.plan.generationId).toBe(draft.plan.generationId);
    expect(await succeeded(draft)).toBe(1);
  });

  it.each(['PUBLISHED', 'NEEDS_REVIEW', 'SUPERSEDED', 'ARCHIVED'] as const)(
    'refuses a %s plan',
    async (status) => {
      const draft = await newDraft();
      await db.update(s.mealPlans).set({ status }).where(eq(s.mealPlans.id, draft.plan.id));
      await expectRefused(await replace(draft), 422, 'PLAN_NOT_EDITABLE');
      expect((await read(draft.plan.id)).items).toEqual(draft.items);
    },
  );

  it('asks for a reason behind the same safety gate as a new plan', async () => {
    const draft = await newDraft({ pregnant: true });
    await expectRefused(await replace(draft), 403, 'BLOCKED_REQUIRES_OVERRIDE');
    expect((await read(draft.plan.id)).items).toEqual(draft.items);
    const replaced = planWithItems.parse(
      await okJson(await replace(draft, { override: { reason: 'Seen again this week' } })),
    );
    const [generation] = await db
      .select({ override: s.planGenerations.override })
      .from(s.planGenerations)
      .where(eq(s.planGenerations.id, replaced.plan.generationId ?? ''));
    expect(generation?.override).toMatchObject({
      reason: 'Seen again this week',
      byUserId: seeded.coachUserId,
    });
  });

  it("answers another coach's and another organization's plan 404, as a missing one", async () => {
    const draft = await newDraft();
    const missing = { ...draft, plan: { ...draft.plan, id: crypto.randomUUID() } };
    for (const token of [tokenOtherCoach, tokenOtherOrg]) {
      const res = await replace(draft, {}, token);
      expect(res.status).toBe(404);
      expect(await problemOf(res)).toEqual(await problemOf(await replace(missing, {}, token)));
    }
    expect((await read(draft.plan.id)).items).toEqual(draft.items);
  });
});

describe("a food that breaks one of the client's dietary rules, O501", () => {
  let foods: Record<
    'haram' | 'unrecorded' | 'meat' | 'beef' | 'pork' | 'alcohol' | 'plain',
    string
  >;

  beforeAll(async () => {
    const [template] = await db.select().from(s.foods).limit(1);
    if (!template) throw new Error('seed has no food');
    const plain = { halalStatus: 'HALAL', vegetarian: true, vegan: true } as const;
    const add = async (name: string, dietaryFlags: typeof s.foods.$inferInsert.dietaryFlags) => {
      const [food] = await db
        .insert(s.foods)
        .values({
          ...template,
          id: crypto.randomUUID(),
          name: `O501 ${name}`,
          allergenTags: [],
          dietaryFlags,
        })
        .returning({ id: s.foods.id });
      if (!food) throw new Error('food insert failed');
      return food.id;
    };
    foods = {
      plain: await add('plain', plain),
      haram: await add('haram', { ...plain, halalStatus: 'HARAM' }),
      unrecorded: await add('unrecorded', plain),
      meat: await add('meat', { halalStatus: 'HALAL' }),
      beef: await add('beef', { ...plain, containsBeef: true }),
      pork: await add('pork', { ...plain, containsPork: true }),
      alcohol: await add('alcohol', { ...plain, containsAlcohol: true }),
    };
    await db
      .update(s.foods)
      .set({ dietaryFlags: sql`${s.foods.dietaryFlags} - 'halalStatus'` })
      .where(eq(s.foods.id, foods.unrecorded));
  });

  const setRules = async (clientId: string, codes: string[]) => {
    const res = await app.request(`/v1/clients/${clientId}/dietary-profile`, {
      method: 'PUT',
      headers: { authorization: `Bearer ${tokenCoach}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        restrictions: codes.map((code) => ({
          type: code.startsWith('dislike:') ? 'DISLIKE' : 'RELIGIOUS',
          code,
        })),
      }),
    });
    expect(res.status).toBe(200);
    return (await res.json()) as { planFlagged: boolean };
  };
  const patch = (planId: string, ops: object[]) =>
    app.request(`/v1/meal-plans/${planId}`, {
      method: 'PATCH',
      headers: { authorization: `Bearer ${tokenCoach}`, 'content-type': 'application/json' },
      body: JSON.stringify({ ops }),
    });
  const publish = (planId: string) =>
    call(tokenCoach, `/v1/meal-plans/${planId}/publish`, {
      reviewed: true,
      acknowledgeDrift: true,
    });
  const itemsOf = (planId: string) =>
    db
      .select()
      .from(s.mealPlanItems)
      .where(eq(s.mealPlanItems.planId, planId))
      .orderBy(s.mealPlanItems.id);
  const statusOf = async (planId: string) =>
    (
      await db
        .select({ status: s.mealPlans.status })
        .from(s.mealPlans)
        .where(eq(s.mealPlans.id, planId))
    )[0]?.status;
  const draftFor = async (name: string, codes: string[]) => {
    const clientId = await addAssignedClient(`O501 ${name}`, seeded.outletId, seeded.coachId);
    if (codes.length > 0) await setRules(clientId, codes);
    const planId = await addPlan({ clientId, version: 1 }, { days: [1], mealCount: 3 });
    const items = await itemsOf(planId);
    const [item] = items;
    if (!item) throw new Error('the draft has no item');
    return { clientId, planId, items, item };
  };
  const addOp = (foodId: string) => ({
    op: 'add',
    day: 1,
    mealIndex: 0,
    mealSlot: 'breakfast',
    foodId,
    portionGrams: 50,
  });
  const putInPlan = (planId: string, foodId: string) =>
    db
      .update(s.mealPlanItems)
      .set({ foodId })
      .where(and(eq(s.mealPlanItems.planId, planId), eq(s.mealPlanItems.mealIndex, 0)));

  const RULES = [
    ['halal', 'haram'],
    ['halal', 'unrecorded'],
    ['vegetarian', 'meat'],
    ['vegan', 'meat'],
    ['no_beef', 'beef'],
    ['no_pork', 'pork'],
    ['no_alcohol', 'alcohol'],
  ] as const;

  it.each(RULES)('%s: refuses the %s food on swap, add, copy and publish', async (rule, kind) => {
    const { planId, items, item } = await draftFor(`${rule} ${kind}`, [`religious:${rule}`]);
    const foodId = foods[kind];
    for (const ops of [
      [{ op: 'swap', itemId: item.id, foodId }],
      [{ op: 'set-portion', itemId: item.id, portionGrams: 5 }, addOp(foodId)],
    ]) {
      const res = await patch(planId, ops);
      expect(res.status).toBe(422);
      expect(await res.json()).toMatchObject({
        code: 'FOOD_RULE_CONFLICT',
        detail: `rule=${rule}, foodId=${foodId}`,
      });
      expect(await itemsOf(planId)).toEqual(items);
    }

    await putInPlan(planId, foodId);
    const copied = await patch(planId, [{ op: 'apply-day-to-week', day: 1 }]);
    expect(copied.status).toBe(422);
    expect(await copied.json()).toMatchObject({ code: 'FOOD_RULE_CONFLICT' });
    const refused = await publish(planId);
    expect(refused.status).toBe(422);
    const problem = (await refused.json()) as { code: string; detail: string };
    expect(problem.code).toBe('FOOD_RULE_CONFLICT');
    expect(problem.detail).toContain(`O501 ${kind} (${rule}, option 1, item `);
    expect(await statusOf(planId)).toBe('DRAFT');

    expect(
      (await patch(planId, [{ op: 'swap', itemId: item.id, foodId: foods.plain }])).status,
    ).toBe(200);
    expect((await publish(planId)).status).toBe(200);
  });

  it('takes the same foods for a client without the rule, and a disliked one', async () => {
    const { planId } = await draftFor('no rule', [`dislike:${foods.haram}`]);
    const res = await patch(planId, [addOp(foods.haram), addOp(foods.pork)]);
    expect(res.status).toBe(200);
    expect((await publish(planId)).status).toBe(200);
  });

  it('holds a published plan that breaks an added rule', async () => {
    const { clientId, planId } = await draftFor('live plan', []);
    await putInPlan(planId, foods.haram);
    expect((await publish(planId)).status).toBe(200);
    expect((await setRules(clientId, ['religious:halal'])).planFlagged).toBe(true);
    expect(await statusOf(planId)).toBe('NEEDS_REVIEW');
  });

  it("says in the food list which rule of the client's a food breaks", async () => {
    const { clientId } = await draftFor('food list', ['religious:halal', `dislike:${foods.plain}`]);
    const listed = async (query: string) => {
      const res = await call(tokenCoach, `/v1/foods?q=O501${query}`);
      return new Map(foodList.parse(await okJson(res)).items.map((f) => [f.id, f.brokenRule]));
    };
    const forClient = await listed(`&clientId=${clientId}`);
    expect(forClient.get(foods.haram)).toBe('halal');
    expect(forClient.get(foods.unrecorded)).toBe('halal');
    expect(forClient.get(foods.plain)).toBeNull();
    expect((await listed('')).get(foods.haram)).toBeUndefined();
  });

  it('answers 404 without dietary.read, though the plain list still works', async () => {
    const { clientId } = await draftFor('food list grant', ['religious:halal']);
    try {
      denied.add('dietary.read');
      expect((await call(tokenCoach, `/v1/foods?clientId=${clientId}`)).status).toBe(404);
      expect((await call(tokenCoach, '/v1/foods')).status).toBe(200);
    } finally {
      denied.clear();
    }
  });

  it("answers 404 for a client the coach can't read, as for a missing one", async () => {
    const { clientId } = await draftFor('food list scope', ['religious:halal']);
    for (const [token, id] of [
      [tokenOtherCoach, clientId],
      [tokenOtherOrg, clientId],
      [tokenCoach, otherOrgClientId],
    ] as const) {
      const res = await call(token, `/v1/foods?clientId=${id}`);
      expect(res.status).toBe(404);
      expect(await problemOf(res)).toEqual(
        await problemOf(await call(token, `/v1/foods?clientId=${crypto.randomUUID()}`)),
      );
    }
  });
});

describe("applying a check-in's new targets keeps the live plan's meal count (O534)", () => {
  const setWorkspaceMealCount = async (mealCount: 3 | 4 | 5) => {
    await db
      .update(s.tenantConfigs)
      .set({ manifest: { ...manifest, aiConfig: { ...manifest.aiConfig, mealCount } } })
      .where(eq(s.tenantConfigs.orgId, seeded.orgId));
    resetRegistryCache();
  };

  afterAll(async () => {
    await setWorkspaceMealCount(manifest.aiConfig.mealCount);
  });

  type Live = { status: 'PUBLISHED' | 'NEEDS_REVIEW' | 'DRAFT'; mealCount?: 3 | 4 | 5 };
  const published = (mealCount?: 3 | 4 | 5): Live => ({
    status: 'PUBLISHED',
    ...(mealCount === undefined ? {} : { mealCount }),
  });
  const held = (mealCount: 3 | 4 | 5): Live => ({ status: 'NEEDS_REVIEW', mealCount });
  const draft = (mealCount: 3 | 4 | 5): Live => ({ status: 'DRAFT', mealCount });

  it.each([
    { name: 'live plan of 3', versions: [published(3)], workspace: 4, expected: 3 },
    { name: 'live plan of 4', versions: [published(4)], workspace: 3, expected: 4 },
    { name: 'live plan of 5', versions: [published(5)], workspace: 3, expected: 5 },
    { name: 'no stored count', versions: [published()], workspace: 5, expected: 5 },
    { name: 'held plan of 3', versions: [held(3)], workspace: 4, expected: 3 },
    { name: 'held plan of 4', versions: [held(4)], workspace: 3, expected: 4 },
    { name: 'held plan of 5', versions: [held(5)], workspace: 3, expected: 5 },
    {
      name: 'published over older held',
      versions: [held(5), published(4)],
      workspace: 3,
      expected: 4,
    },
    { name: 'newest of two held', versions: [held(4), held(5)], workspace: 3, expected: 5 },
    {
      name: 'published under a newer draft',
      versions: [published(4), draft(5)],
      workspace: 3,
      expected: 4,
    },
  ] as const)(
    '$name, workspace setting $workspace: $expected meals',
    async ({ versions, workspace, expected }) => {
      await setWorkspaceMealCount(workspace);
      const { outletId } = seeded;
      const clientId = await addAssignedClient('Adjusted client', outletId, seeded.coachId);
      const [goal] = await db
        .insert(s.clientGoals)
        .values({
          clientId,
          outletId,
          preset: 'LOSE',
          rate: 'STANDARD',
          startDate: '2026-07-01',
          startWeightKg: 80,
          expectedWeeklyDeltaKg: -0.5,
        })
        .returning();
      if (!goal) throw new Error('goal insert failed');
      const [checkIn] = await db
        .insert(s.checkIns)
        .values({
          clientId,
          outletId,
          goalId: goal.id,
          scheduledFor: '2026-07-30',
          engineOutput: { type: 'ADJUST_TARGETS', newTargets: TARGETS },
        })
        .returning();
      if (!checkIn) throw new Error('check-in insert failed');
      for (const [index, { status, mealCount }] of versions.entries()) {
        await addPlan(
          {
            clientId,
            version: index + 1,
            status,
            ...(status === 'DRAFT' ? {} : { publishedAt: '2026-07-01T09:00:00Z' }),
          },
          { days: [1], ...(mealCount === undefined ? {} : { mealCount }) },
        );
      }

      const applied = planWithItems
        .pick({ items: true })
        .parse(await okJson(await call(tokenCoach, `/v1/check-ins/${checkIn.id}/apply`, {})));

      expect((await versionsOf(clientId))[0]).toMatchObject({
        version: versions.length + 1,
        mealCount: expected,
      });
      expect(new Set(applied.items.map((item) => item.mealIndex)).size).toBe(expected);
    },
  );
});
