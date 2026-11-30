import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { and, eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it, vi } from 'vitest';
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
  planDiffResponse,
  planDriftResponse,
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
/** Exactly the targets, so a day of one such item is in band. */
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

/** A plan row, its generation (when `mealCount` is given) and one on-target item per `days`. */
const addPlan = async (
  row: PlanRow,
  opts: {
    days?: number[];
    mealCount?: number;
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
  if (days.length > 0) {
    await db.insert(s.mealPlanItems).values(
      days.map((day) => ({
        planId: plan.id,
        day,
        mealIndex: 0,
        mealSlot: 'lunch' as const,
        mealName: 'Lunch',
        foodId,
        portionGrams: 100,
        macros: ON_TARGET,
      })),
    );
  }
  return plan.id;
};

const login = async (email: string) => {
  const res = await app.request('/v1/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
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
  const [food] = await db
    .select({ id: s.foods.id, per100g: s.foods.per100g })
    .from(s.foods)
    .where(sql`${s.foods.allergenTags} = '{}' and (${s.foods.per100g}->>'fiberG')::float8 > 0`)
    .limit(1);
  if (!food) throw new Error('seed has no allergen-free food with fiber');
  foodId = food.id;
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

describe('GET /v1/meal-plans/{id}', () => {
  it('answers 200 with exactly the documented shape, mealCount included', async () => {
    const body = await okJson(await call(tokenOtherCoach, `/v1/meal-plans/${otherCoachPlanId}`));
    expect(planWithItems.parse(body)).toEqual(body);
  });
});

describe('GET /v1/meal-plans/{id}/drift', () => {
  let planId = '';

  beforeAll(async () => {
    const clientId = await addAssignedClient('Drift client', seeded.outletId, seeded.coachId);
    planId = await addPlan({ clientId, version: 1 }, { days: [1, 2, 3, 4, 5, 6] });
    // Day 6 runs 25% over on kcal; day 7 has no items.
    await db
      .update(s.mealPlanItems)
      .set({ macros: { ...ON_TARGET, kcal: 2500 } })
      .where(and(eq(s.mealPlanItems.planId, planId), eq(s.mealPlanItems.day, 6)));
  });

  it('answers 200 with exactly the documented shape', async () => {
    const body = await okJson(await call(tokenCoach, driftUrl(planId)));
    expect(planDriftResponse.parse(body)).toEqual(body);
  });

  it('bands each day, counts the week, and counts an empty day as off target (O17)', async () => {
    const drift = planDriftResponse.parse(await okJson(await call(tokenCoach, driftUrl(planId))));
    expect(drift).toMatchObject({
      planId,
      kcalTolerancePct: manifest.aiConfig.kcalTolerancePct,
      macroTolerancePct: manifest.aiConfig.macroTolerancePct,
      daysInBand: 5,
    });
    expect(drift.days.map((d) => [d.day, d.inBand, d.empty])).toEqual([
      [1, true, false],
      [2, true, false],
      [3, true, false],
      [4, true, false],
      [5, true, false],
      [6, false, false],
      [7, false, true],
    ]);
    expect(drift.days[5]).toMatchObject({ kcal: 2500, proteinG: 150 });
    expect(drift.days[6]).toMatchObject({ kcal: 0, proteinG: 0, fatG: 0, carbsG: 0, fiberG: 0 });
  });

  it("sums each day's fiber from the catalog by grams", async () => {
    const drift = planDriftResponse.parse(await okJson(await call(tokenCoach, driftUrl(planId))));
    for (const day of drift.days.slice(0, 6)) expect(day.fiberG).toBeCloseTo(foodFiberG, 6);
    // Two more items on day 1 add their fiber to that day only.
    await db.insert(s.mealPlanItems).values(
      [50, 250].map((portionGrams) => ({
        planId,
        day: 1,
        mealIndex: 1,
        mealSlot: 'dinner' as const,
        mealName: 'Dinner',
        foodId,
        portionGrams,
        macros: { kcal: 0, proteinG: 0, fatG: 0, carbsG: 0 },
      })),
    );
    const after = planDriftResponse.parse(await okJson(await call(tokenCoach, driftUrl(planId))));
    expect(after.days[0]?.fiberG).toBeCloseTo(foodFiberG * 4, 6);
    expect(after.days[1]?.fiberG).toBeCloseTo(foodFiberG, 6);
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
          day: 1,
          slot: 'lunch',
          foodId,
          kind: 'portion',
          fromGrams: 100,
          toGrams: 150,
          kcalDelta: 1000,
        },
        { day: 2, slot: 'lunch', foodId, kind: 'added', toGrams: 100, kcalDelta: 2000 },
      ],
    });
    expect(await diffOf(live)).toEqual({
      planId: live,
      live: { id: live, version: 1 },
      entries: [],
    });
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

describe('POST /v1/meal-plans/{id}/publish with an empty day (O17)', () => {
  it('refuses without the drift acknowledgement and publishes with it', async () => {
    const clientId = await addAssignedClient('Empty day client', seeded.outletId, seeded.coachId);
    const planId = await addPlan({ clientId, version: 1 }, { days: [1, 2, 3, 4, 5, 6] });

    const refused = await call(tokenCoach, `/v1/meal-plans/${planId}/publish`, { reviewed: true });
    expect(refused.status).toBe(422);
    expect(await refused.json()).toMatchObject({ code: 'DRIFT_ACK_REQUIRED', detail: 'days=7' });
    expect((await versionsOf(clientId))[0]?.status).toBe('DRAFT');

    const published = await call(tokenCoach, `/v1/meal-plans/${planId}/publish`, {
      reviewed: true,
      acknowledgeDrift: true,
    });
    expect(published.status).toBe(200);
    expect((await versionsOf(clientId))[0]?.status).toBe('PUBLISHED');
  });

  it('publishes a full week in band without the acknowledgement', async () => {
    const clientId = await addAssignedClient('Full week client', seeded.outletId, seeded.coachId);
    const planId = await addPlan({ clientId, version: 1 }, { days: [1, 2, 3, 4, 5, 6, 7] });
    const res = await call(tokenCoach, `/v1/meal-plans/${planId}/publish`, { reviewed: true });
    expect(res.status).toBe(200);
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
  const WEEK = [1, 2, 3, 4, 5, 6, 7];

  it('refuses to publish a draft generated before a dietary profile change', async () => {
    const clientId = await addAssignedClient(
      'Profile change client',
      seeded.outletId,
      seeded.coachId,
    );
    const planId = await addPlan({ clientId, version: 1 }, { days: WEEK, mealCount: 3 });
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
      expect(problem.detail).toContain(`${egg.name} (egg, day ${day}, item ${i})`);
    }
    expect(await statusOf(planId)).toBe('DRAFT');
  });

  it('refuses to publish a needs-review plan unchanged, and publishes it once the item is removed', async () => {
    const clientId = await addAssignedClient(
      'Needs review client',
      seeded.outletId,
      seeded.coachId,
    );
    const planId = await addPlan({ clientId, version: 1 }, { days: WEEK, mealCount: 3 });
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
      { days: WEEK, mealCount: 3, restrictionCodes: ['religious:halal'] },
    );
    const before = planDriftResponse.parse(await okJson(await call(tokenCoach, driftUrl(planId))));
    expect(before.allergens).toEqual({
      solvedWith: ['religious:halal'],
      checkedAgainst: [],
      conflicts: [],
    });

    const itemId = await addEggItem(planId, 4);
    await setAllergies(clientId, ['allergen:egg', 'allergen:peanut']);
    const after = planDriftResponse.parse(await okJson(await call(tokenCoach, driftUrl(planId))));
    expect(after.allergens).toEqual({
      solvedWith: ['religious:halal'],
      checkedAgainst: ['egg', 'peanut'],
      conflicts: [
        { itemId, foodId: egg.id, foodName: egg.name, day: 4, mealIndex: 1, allergen: 'egg' },
      ],
    });
  });
});

describe('publish and older versions waiting for review', () => {
  it("supersedes the needs-review version, and only that client's", async () => {
    const week = [1, 2, 3, 4, 5, 6, 7];
    const clientId = await addAssignedClient(
      'Older review client',
      seeded.outletId,
      seeded.coachId,
    );
    const older = await addPlan({ clientId, version: 1, status: 'NEEDS_REVIEW' }, { days: week });
    const draft = await addPlan({ clientId, version: 2 }, { days: week });
    const otherClient = await addAssignedClient(
      'Untouched client',
      seeded.outletId,
      seeded.coachId,
    );
    const untouched = await addPlan(
      { clientId: otherClient, version: 1, status: 'NEEDS_REVIEW' },
      { days: week },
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
