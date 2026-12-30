import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { and, count, eq, inArray, isNull } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it } from 'vitest';
import { TOKEN_TRANSPORT_BODY, TOKEN_TRANSPORT_HEADER } from '@gymos/core';
import { schema as s, seed, type Db } from '@gymos/db';
import { hashPassword, resetPrincipalCache } from '@gymos/modules/identity';
import {
  resetManifestCache,
  resetRegistryCache,
  tenantManifestSchema,
} from '@gymos/modules/tenancy';
import { buildApp, type App } from '../src/app';

const JWT_SECRET = 'a-test-jwt-access-secret-that-is-long-enough';
const PASSWORD = 'org-scope-test-password';
const TARGETS = { kcal: 2000, proteinG: 150, fatG: 65, carbsG: 180, fiberG: 28 };

const manifest = tenantManifestSchema.parse(
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '../../../infra/tenants/pilot.json'), 'utf8'),
  ),
);

type Ids = { clientId: string; checkInId: string; planId: string; goalId: string };

let app: App;
let db: Db;
/** a, b: the two organizations' coaches. c: a COACH-only coach in a. admin: a's org-wide admin, no coach. */
const token = { a: '', b: '', c: '', admin: '' };
const blank = (): Ids => ({ clientId: '', checkInId: '', planId: '', goalId: '' });
/** u is a client in a's organization assigned to c, not to a's coach. */
const ids = { a: blank(), b: blank(), u: blank() };
let before = { a: '', b: '', u: '', tables: '' };

/** Solver-backed: seeded per call, so a meal may miss tolerance; both answers come after the check. */
const SOLVED = [200, 422];

/** Every endpoint that takes a client, check-in, plan or goal id; writes carry a valid body. */
const ENDPOINTS: { method: string; route: string; body?: unknown; ownStatus: number[] }[] = [
  { method: 'GET', route: '/v1/clients/{clientId}', ownStatus: [200] },
  { method: 'GET', route: '/v1/clients/{clientId}/credentials.pdf', ownStatus: [422] },
  { method: 'GET', route: '/v1/clients/{clientId}/notes', ownStatus: [200] },
  { method: 'GET', route: '/v1/clients/{clientId}/vitals', ownStatus: [200] },
  { method: 'GET', route: '/v1/clients/{clientId}/dietary-profile', ownStatus: [200] },
  { method: 'GET', route: '/v1/clients/{clientId}/goals', ownStatus: [200] },
  { method: 'GET', route: '/v1/clients/{clientId}/check-ins', ownStatus: [200] },
  { method: 'GET', route: '/v1/clients/{clientId}/meal-plans', ownStatus: [200] },
  { method: 'GET', route: '/v1/clients/{clientId}/progress', ownStatus: [200] },
  { method: 'GET', route: '/v1/foods?clientId={clientId}', ownStatus: [200] },
  { method: 'GET', route: '/v1/clients/{clientId}/meal-plans/results', ownStatus: [200] },
  { method: 'GET', route: '/v1/check-ins/{checkInId}', ownStatus: [200] },
  { method: 'GET', route: '/v1/meal-plans/{planId}', ownStatus: [200] },
  { method: 'GET', route: '/v1/meal-plans/{planId}/drift', ownStatus: [200] },
  { method: 'GET', route: '/v1/meal-plans/{planId}/diff', ownStatus: [200] },
  { method: 'GET', route: '/v1/meal-plans/{planId}/diet-plan.pdf', ownStatus: [200] },
  { method: 'PATCH', route: '/v1/clients/{clientId}', body: { heightCm: 176 }, ownStatus: [200] },
  {
    method: 'POST',
    route: '/v1/clients/{clientId}/signature',
    body: {
      signaturePngBase64:
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      signedAt: new Date().toISOString(),
    },
    ownStatus: [200],
  },
  {
    method: 'POST',
    route: '/v1/clients/{clientId}/notes',
    body: { body: 'Org scope note', writtenAt: new Date().toISOString() },
    ownStatus: [200],
  },
  {
    method: 'POST',
    route: '/v1/clients/{clientId}/vitals',
    body: { weightKg: 84.2 },
    ownStatus: [200],
  },
  {
    method: 'PUT',
    route: '/v1/clients/{clientId}/dietary-profile',
    body: { restrictions: [] },
    ownStatus: [200],
  },
  {
    method: 'POST',
    route: '/v1/clients/{clientId}/dietary-profile/preview',
    body: { restrictions: [] },
    ownStatus: [200],
  },
  {
    method: 'POST',
    route: '/v1/clients/{clientId}/goals',
    body: { preset: 'LOSE', rate: 'STANDARD', startWeightKg: 84 },
    ownStatus: [200],
  },
  {
    method: 'PUT',
    route: '/v1/clients/{clientId}/goal',
    body: {
      activityLevel: 1.55,
      preset: 'LOSE',
      rate: 'STANDARD',
      startWeightKg: 84,
      targetWeightKg: 78,
    },
    ownStatus: [200],
  },
  {
    method: 'POST',
    route: '/v1/clients/{clientId}/check-ins',
    body: { vitals: { weightKg: 84 }, adherenceRating: 4 },
    ownStatus: [200],
  },
  {
    method: 'PATCH',
    route: '/v1/check-ins/{checkInId}',
    body: { vitals: { weightKg: 84 }, adherenceRating: 3 },
    ownStatus: [200],
  },
  {
    method: 'POST',
    route: '/v1/check-ins/{checkInId}/apply',
    body: { override: { reason: 'Cleared by a doctor' } },
    ownStatus: [422],
  },
  {
    method: 'POST',
    route: '/v1/clients/{clientId}/meal-plans/generate',
    body: {},
    ownStatus: SOLVED,
  },
  {
    method: 'PATCH',
    route: '/v1/meal-plans/{planId}',
    body: { ops: [{ op: 'set-title', title: 'Org scope plan' }] },
    ownStatus: [200],
  },
  {
    method: 'POST',
    route: '/v1/meal-plans/{planId}/check',
    body: { ops: [{ op: 'remove-option', mealIndex: 0, option: 2 }] },
    ownStatus: [200],
  },
  {
    method: 'POST',
    route: '/v1/meal-plans/{planId}/days/1/meals/0/regenerate',
    ownStatus: SOLVED,
  },
  {
    method: 'POST',
    route: '/v1/meal-plans/{planId}/regenerate',
    body: { generationId: '01a2a32a-ba46-71eb-9a67-1c3daf6ecaca' },
    ownStatus: [409],
  },
  {
    method: 'POST',
    route: '/v1/meal-plans/{planId}/snacks',
    body: { mealCount: 4, shown: [] },
    ownStatus: [409],
  },
  {
    method: 'POST',
    route: '/v1/meal-plans/{planId}/snacks/remove',
    body: { mealCount: 4, mealIndex: 2, shown: [] },
    ownStatus: [409],
  },
  { method: 'POST', route: '/v1/meal-plans/{planId}/draft', body: {}, ownStatus: [409] },
  {
    method: 'POST',
    route: '/v1/meal-plans/{planId}/publish',
    body: { reviewed: true, acknowledgeDrift: true },
    ownStatus: [200],
  },
  // After publish, so the own plan is no longer a draft and stays as it is.
  { method: 'DELETE', route: '/v1/meal-plans/{planId}', ownStatus: [422] },
  { method: 'PATCH', route: '/v1/goals/{goalId}', body: { status: 'ACHIEVED' }, ownStatus: [200] },
];

const urlFor = (route: string, target: Ids) =>
  route.replace(/\{(\w+)\}/g, (_, key: string) => target[key as keyof Ids]);

const call = (bearer: string, method: string, url: string, body?: unknown) =>
  app.request(url, {
    method,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

/** A problem body without its per-request id, to compare two answers. */
const problemOf = async (res: Response) => {
  const { requestId: _requestId, ...rest } = (await res.json()) as Record<string, unknown>;
  return rest;
};

/** Everything the endpoints above can write for one client, to prove a refused call wrote nothing. */
const snapshot = async (clientId: string): Promise<string> => {
  const plans = await db.select().from(s.mealPlans).where(eq(s.mealPlans.clientId, clientId));
  const planIds = plans.map((p) => p.id);
  const byPlan = <T>(read: (ids: string[]) => Promise<T[]>) =>
    planIds.length === 0 ? Promise.resolve([]) : read(planIds);
  return JSON.stringify({
    client: await db.select().from(s.clients).where(eq(s.clients.id, clientId)),
    notes: await db.select().from(s.coachNotes).where(eq(s.coachNotes.clientId, clientId)),
    vitals: await db.select().from(s.vitals).where(eq(s.vitals.clientId, clientId)),
    goals: await db.select().from(s.clientGoals).where(eq(s.clientGoals.clientId, clientId)),
    checkIns: await db.select().from(s.checkIns).where(eq(s.checkIns.clientId, clientId)),
    dietary: await db
      .select()
      .from(s.clientDietaryProfiles)
      .where(eq(s.clientDietaryProfiles.clientId, clientId)),
    plans,
    items: await byPlan((p) =>
      db.select().from(s.mealPlanItems).where(inArray(s.mealPlanItems.planId, p)),
    ),
    generations: await db
      .select()
      .from(s.planGenerations)
      .where(eq(s.planGenerations.clientId, clientId)),
    feedback: await byPlan((p) =>
      db.select().from(s.aiFeedbackEvents).where(inArray(s.aiFeedbackEvents.planId, p)),
    ),
    attention: await db
      .select()
      .from(s.clientAttention)
      .where(eq(s.clientAttention.clientId, clientId)),
  });
};

/**
 * Row counts of the tables the endpoints write without a client or plan column: audit rows name
 * many resource types, notifications are keyed by recipient.
 */
const tableCounts = async (): Promise<string> =>
  JSON.stringify({
    audit: await db.select({ n: count() }).from(s.auditLog),
    notifications: await db.select({ n: count() }).from(s.notifications),
  });

const login = async (email: string): Promise<string> => {
  const res = await app.request('/v1/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  expect(res.status).toBe(200);
  return ((await res.json()) as { accessToken: string }).accessToken;
};

/** A second organization whose coach holds COACH and an org-wide ORG_ADMIN. */
const addOrganization = async (): Promise<Ids> => {
  const [org] = await db.insert(s.organizations).values({ name: 'Second Gym' }).returning();
  if (!org) throw new Error('org insert failed');
  const [outlet] = await db
    .insert(s.outlets)
    .values({ orgId: org.id, name: 'Second Branch', timezone: 'Asia/Karachi' })
    .returning();
  if (!outlet) throw new Error('outlet insert failed');
  const [user] = await db
    .insert(s.users)
    .values({
      email: 'coach@second.local',
      name: 'Second Coach',
      passwordHash: await hashPassword(PASSWORD),
    })
    .returning();
  if (!user) throw new Error('user insert failed');
  await db.insert(s.memberships).values([
    { userId: user.id, role: 'COACH', orgId: org.id, outletId: outlet.id },
    { userId: user.id, role: 'ORG_ADMIN', orgId: org.id },
  ]);
  const [coach] = await db.insert(s.coaches).values({ userId: user.id }).returning();
  if (!coach) throw new Error('coach insert failed');
  const [client] = await db
    .insert(s.clients)
    .values({
      outletId: outlet.id,
      name: 'Second Org Client',
      sex: 'M',
      dob: '1990-01-01',
      heightCm: 180,
      activityLevel: 1.55,
    })
    .returning();
  if (!client) throw new Error('client insert failed');
  await db
    .insert(s.coachAssignments)
    .values({ coachId: coach.id, clientId: client.id, outletId: outlet.id });
  await db.insert(s.vitals).values({
    clientId: client.id,
    outletId: outlet.id,
    recordedAt: '2026-11-01T08:00:00Z',
    recordedBy: user.id,
    weightKg: 90,
  });
  const [goal] = await db
    .insert(s.clientGoals)
    .values({
      clientId: client.id,
      outletId: outlet.id,
      preset: 'LOSE',
      rate: 'STANDARD',
      startDate: '2026-11-01',
      startWeightKg: 90,
      expectedWeeklyDeltaKg: -0.5,
    })
    .returning();
  if (!goal) throw new Error('goal insert failed');
  const [checkIn] = await db
    .insert(s.checkIns)
    .values({
      clientId: client.id,
      outletId: outlet.id,
      goalId: goal.id,
      scheduledFor: '2026-11-08',
      status: 'DUE',
    })
    .returning();
  if (!checkIn) throw new Error('check-in insert failed');
  const [plan] = await db
    .insert(s.mealPlans)
    .values({
      clientId: client.id,
      coachId: coach.id,
      outletId: outlet.id,
      version: 1,
      status: 'DRAFT',
      targets: TARGETS,
    })
    .returning();
  if (!plan) throw new Error('plan insert failed');
  return { clientId: client.id, checkInId: checkIn.id, planId: plan.id, goalId: goal.id };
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
  const seeded = await seed(db, {
    coachPasswordHash: await hashPassword(PASSWORD),
    tenantManifest: manifest as unknown as Record<string, unknown>,
    tenantSlug: manifest.slug,
  });
  app = buildApp({ db, manifest, env: { JWT_ACCESS_SECRET: JWT_SECRET, AI_MODE: 'fallback' } });
  token.a = await login('coach@pilot.local');

  const generated = await call(
    token.a,
    'POST',
    `/v1/clients/${seeded.demoClientId}/meal-plans/generate`,
    {},
  );
  expect(generated.status).toBe(200);
  const [completed] = await db
    .select({ id: s.checkIns.id })
    .from(s.checkIns)
    .where(and(eq(s.checkIns.clientId, seeded.demoClientId), eq(s.checkIns.status, 'COMPLETED')))
    .limit(1);
  const [goal] = await db
    .select({ id: s.clientGoals.id })
    .from(s.clientGoals)
    .where(eq(s.clientGoals.clientId, seeded.demoClientId))
    .limit(1);
  if (!completed || !goal) throw new Error('seeded history missing');
  ids.a = {
    clientId: seeded.demoClientId,
    checkInId: completed.id,
    planId: ((await generated.json()) as { plan: { id: string } }).plan.id,
    goalId: goal.id,
  };

  ids.b = await addOrganization();
  token.b = await login('coach@second.local');

  // A COACH-only coach and an admin with no coach profile, both in the first organization.
  const addUser = async (email: string, role: 'COACH' | 'ORG_ADMIN') => {
    const [user] = await db
      .insert(s.users)
      .values({ email, name: email, passwordHash: await hashPassword(PASSWORD) })
      .returning();
    if (!user) throw new Error('user insert failed');
    await db.insert(s.memberships).values({
      userId: user.id,
      role,
      orgId: seeded.orgId,
      ...(role === 'COACH' ? { outletId: seeded.outletId } : {}),
    });
    if (role === 'ORG_ADMIN') return null;
    const [coach] = await db.insert(s.coaches).values({ userId: user.id }).returning();
    if (!coach) throw new Error('coach insert failed');
    return coach.id;
  };
  const coachC = await addUser('coach-c@pilot.local', 'COACH');
  await addUser('admin-only@pilot.local', 'ORG_ADMIN');
  token.c = await login('coach-c@pilot.local');
  token.admin = await login('admin-only@pilot.local');

  // A client built through the API like the seeded one, then handed to coach c.
  const created = await call(token.a, 'POST', '/v1/clients', {
    name: 'Unassigned Client',
    sex: 'F',
    dob: '1992-03-04',
    heightCm: 165,
    activityLevel: 1.375,
  });
  expect(created.status).toBe(200);
  const clientId = ((await created.json()) as { id: string }).id;
  const setup = [
    ['POST', `/v1/clients/${clientId}/vitals`, { weightKg: 70 }],
    [
      'POST',
      `/v1/clients/${clientId}/goals`,
      { preset: 'LOSE', rate: 'STANDARD', startWeightKg: 70 },
    ],
    [
      'POST',
      `/v1/clients/${clientId}/check-ins`,
      { vitals: { weightKg: 69.7 }, adherenceRating: 4 },
    ],
  ] as const;
  for (const [method, url, body] of setup) {
    const res = await call(token.a, method, url, body);
    expect(res.status, url).toBe(200);
  }
  const plan = await call(token.a, 'POST', `/v1/clients/${clientId}/meal-plans/generate`, {});
  expect(plan.status).toBe(200);
  await db
    .update(s.coachAssignments)
    .set({ unassignedAt: '2026-11-29T00:00:00Z' })
    .where(eq(s.coachAssignments.clientId, clientId));
  if (coachC === null) throw new Error('coach c missing');
  await db
    .insert(s.coachAssignments)
    .values({ coachId: coachC, clientId, outletId: seeded.outletId });
  const active = await db
    .select({ coachId: s.coachAssignments.coachId })
    .from(s.coachAssignments)
    .where(and(eq(s.coachAssignments.clientId, clientId), isNull(s.coachAssignments.unassignedAt)));
  expect(active).toEqual([{ coachId: coachC }]);
  const [uCheckIn] = await db
    .select({ id: s.checkIns.id })
    .from(s.checkIns)
    .where(and(eq(s.checkIns.clientId, clientId), eq(s.checkIns.status, 'COMPLETED')));
  const [uGoal] = await db
    .select({ id: s.clientGoals.id })
    .from(s.clientGoals)
    .where(eq(s.clientGoals.clientId, clientId));
  if (!uCheckIn || !uGoal) throw new Error('unassigned client history missing');
  ids.u = {
    clientId,
    checkInId: uCheckIn.id,
    planId: ((await plan.json()) as { plan: { id: string } }).plan.id,
    goalId: uGoal.id,
  };

  before = {
    a: await snapshot(ids.a.clientId),
    b: await snapshot(ids.b.clientId),
    u: await snapshot(ids.u.clientId),
    tables: await tableCounts(),
  };
});

describe('org-level checks stay inside the actor organization', () => {
  const missing: Ids = {
    clientId: crypto.randomUUID(),
    checkInId: crypto.randomUUID(),
    planId: crypto.randomUUID(),
    goalId: crypto.randomUUID(),
  };

  it.each(ENDPOINTS)(
    "another coach's or organization's id is not found: $method $route",
    async (ep) => {
      for (const [bearer, target] of [
        [token.b, ids.a],
        [token.b, ids.u],
        [token.a, ids.b],
        [token.c, ids.a],
        [token.c, ids.b],
      ] as const) {
        const res = await call(bearer, ep.method, urlFor(ep.route, target), ep.body);
        expect(res.status).toBe(404);
        const absent = await call(bearer, ep.method, urlFor(ep.route, missing), ep.body);
        expect(absent.status).toBe(404);
        expect(await problemOf(res)).toEqual(await problemOf(absent));
      }
    },
  );

  it("wrote nothing to either organization's records", async () => {
    expect(await snapshot(ids.a.clientId)).toBe(before.a);
    expect(await snapshot(ids.b.clientId)).toBe(before.b);
    expect(await snapshot(ids.u.clientId)).toBe(before.u);
    expect(await tableCounts()).toBe(before.tables);
  });

  it("lists and queues show only the organization's own clients", async () => {
    const lists = ['/v1/clients', '/v1/roster?scope=all', '/v1/today?scope=all', '/v1/check-ins'];
    for (const [bearer, own, others] of [
      [token.a, ids.a.clientId, [ids.b.clientId]],
      [token.b, ids.b.clientId, [ids.a.clientId, ids.u.clientId]],
    ] as const) {
      for (const url of lists) {
        const res = await call(bearer, 'GET', url);
        expect(res.status, url).toBe(200);
        const raw = await res.text();
        expect(raw, url).toContain(own);
        for (const other of others) expect(raw, url).not.toContain(other);
      }
      const today = (await (await call(bearer, 'GET', '/v1/today?scope=all')).json()) as {
        counts: unknown;
      };
      const pulse = await call(bearer, 'GET', '/v1/pulse?scope=all');
      expect(pulse.status).toBe(200);
      expect(((await pulse.json()) as { counts: unknown }).counts).toEqual(today.counts);
    }
  });

  it.each(ENDPOINTS)(
    'the same organization still reaches its own id: $method $route',
    async (ep) => {
      const res = await call(token.a, ep.method, urlFor(ep.route, ids.a), ep.body);
      expect(ep.ownStatus, await res.clone().text()).toContain(res.status);
    },
  );

  it.each(ENDPOINTS)(
    'the org-wide grant reaches an unassigned client of the same organization: $method $route',
    async (ep) => {
      const res = await call(token.a, ep.method, urlFor(ep.route, ids.u), ep.body);
      expect(ep.ownStatus, await res.clone().text()).toContain(res.status);
    },
  );

  it('an org-wide admin with no coach profile passes the check in its own organization only', async () => {
    const read = (target: Ids) => call(token.admin, 'GET', `/v1/clients/${target.clientId}`);
    const write = (target: Ids) =>
      call(token.admin, 'POST', `/v1/clients/${target.clientId}/notes`, { body: 'Admin note' });
    expect((await read(ids.u)).status).toBe(200);
    // Past the check, the write still needs a coach profile.
    const own = await write(ids.u);
    expect(own.status).toBe(403);
    expect(((await own.json()) as { code: string }).code).toBe('COACH_REQUIRED');
    for (const res of [await read(ids.b), await write(ids.b)]) {
      expect(res.status).toBe(404);
      expect(await problemOf(res)).toEqual(await problemOf(await read(missing)));
    }
  });

  it('a COACH-only coach sets the status of an assigned client goal, and no other', async () => {
    const setStatus = (goalId: string) =>
      call(token.c, 'PATCH', `/v1/goals/${goalId}`, { status: 'ABANDONED' });
    expect((await setStatus(ids.u.goalId)).status).toBe(200);
    const unassigned = await setStatus(ids.a.goalId);
    expect(unassigned.status).toBe(404);
    expect(await problemOf(unassigned)).toEqual(await problemOf(await setStatus(missing.goalId)));
  });
});
