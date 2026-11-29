import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { and, eq, inArray } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it } from 'vitest';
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
const token = { a: '', b: '' };
const ids: { a: Ids; b: Ids } = {
  a: { clientId: '', checkInId: '', planId: '', goalId: '' },
  b: { clientId: '', checkInId: '', planId: '', goalId: '' },
};
let before: { a: string; b: string } = { a: '', b: '' };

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
  { method: 'GET', route: '/v1/check-ins/{checkInId}', ownStatus: [200] },
  { method: 'GET', route: '/v1/meal-plans/{planId}', ownStatus: [200] },
  { method: 'GET', route: '/v1/meal-plans/{planId}/diet-plan.pdf', ownStatus: [200] },
  { method: 'PATCH', route: '/v1/clients/{clientId}', body: { heightCm: 176 }, ownStatus: [200] },
  {
    method: 'POST',
    route: '/v1/clients/{clientId}/notes',
    body: { body: 'Org scope note' },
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
    body: { adherenceRating: 4 },
    ownStatus: [200],
  },
  {
    method: 'PATCH',
    route: '/v1/check-ins/{checkInId}',
    body: { adherenceRating: 3 },
    ownStatus: [200],
  },
  { method: 'POST', route: '/v1/check-ins/{checkInId}/apply', ownStatus: [422] },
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
    route: '/v1/meal-plans/{planId}/days/1/meals/0/regenerate',
    ownStatus: SOLVED,
  },
  {
    method: 'POST',
    route: '/v1/meal-plans/{planId}/publish',
    body: { reviewed: true, acknowledgeDrift: true },
    ownStatus: [200],
  },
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
    items:
      planIds.length === 0
        ? []
        : await db.select().from(s.mealPlanItems).where(inArray(s.mealPlanItems.planId, planIds)),
  });
};

const login = async (email: string): Promise<string> => {
  const res = await app.request('/v1/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  expect(res.status).toBe(200);
  return ((await res.json()) as { accessToken: string }).accessToken;
};

/** A second organization whose coach holds COACH plus the org-wide ORG_ADMIN, as signup grants. */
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
  before = { a: await snapshot(ids.a.clientId), b: await snapshot(ids.b.clientId) };
});

describe('org-level checks stay inside the actor organization', () => {
  const missing: Ids = {
    clientId: crypto.randomUUID(),
    checkInId: crypto.randomUUID(),
    planId: crypto.randomUUID(),
    goalId: crypto.randomUUID(),
  };

  it.each(ENDPOINTS)("another organization's id is not found: $method $route", async (ep) => {
    for (const [bearer, target] of [
      [token.b, ids.a],
      [token.a, ids.b],
    ] as const) {
      const res = await call(bearer, ep.method, urlFor(ep.route, target), ep.body);
      expect(res.status).toBe(404);
      const absent = await call(bearer, ep.method, urlFor(ep.route, missing), ep.body);
      expect(absent.status).toBe(404);
      expect(await problemOf(res)).toEqual(await problemOf(absent));
    }
  });

  it("wrote nothing to either organization's records", async () => {
    expect(await snapshot(ids.a.clientId)).toBe(before.a);
    expect(await snapshot(ids.b.clientId)).toBe(before.b);
  });

  it("lists and queues show only the organization's own clients", async () => {
    const lists = ['/v1/clients', '/v1/roster?scope=all', '/v1/today?scope=all', '/v1/check-ins'];
    for (const [bearer, own, other] of [
      [token.a, ids.a.clientId, ids.b.clientId],
      [token.b, ids.b.clientId, ids.a.clientId],
    ] as const) {
      for (const url of lists) {
        const res = await call(bearer, 'GET', url);
        expect(res.status, url).toBe(200);
        const raw = await res.text();
        expect(raw, url).toContain(own);
        expect(raw, url).not.toContain(other);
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
});
