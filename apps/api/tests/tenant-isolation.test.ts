import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { count, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it } from 'vitest';
import { TOKEN_TRANSPORT_BODY, TOKEN_TRANSPORT_HEADER } from '@gymos/core';
import { schema, seed, type Db } from '@gymos/db';
import { listClients, resolveClientScope } from '@gymos/modules/coaching';
import { hashPassword, resetPrincipalCache } from '@gymos/modules/identity';
import {
  getManifestForOrg,
  resetManifestCache,
  resetRegistryCache,
  tenantManifestSchema,
} from '@gymos/modules/tenancy';
import { buildApp, type App } from '../src/app';

const JWT_SECRET = 'a-test-jwt-access-secret-that-is-long-enough';
const COACH_PASSWORD = 'pilot-coach-test-password';

let app: App;
let db: Db;
let accessToken = '';
let otherCoachToken = '';
let otherOrgAdminToken = '';
let adminOnlyToken = '';
let orgId = '';
let coachId = '';
let demoClientId = '';
let demoPlanId = '';
let otherOrgClientId = '';
let otherOrgPlanId = '';

const manifest = tenantManifestSchema.parse(
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '../../../infra/tenants/pilot.json'), 'utf8'),
  ),
);

beforeAll(async () => {
  resetManifestCache();
  resetRegistryCache();
  resetPrincipalCache();
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, {
    migrationsFolder: path.resolve(import.meta.dirname, '../../../packages/db/migrations'),
  });
  db = pglite as unknown as Db;
  const seeded = await seed(db, {
    coachPasswordHash: await hashPassword(COACH_PASSWORD),
    tenantManifest: manifest as unknown as Record<string, unknown>,
    tenantSlug: manifest.slug,
  });
  orgId = seeded.orgId;
  coachId = seeded.coachId;
  demoClientId = seeded.demoClientId;
  const [plan] = await db
    .insert(schema.mealPlans)
    .values({
      clientId: demoClientId,
      coachId: seeded.coachId,
      outletId: seeded.outletId,
      version: 1,
      status: 'DRAFT',
      targets: { kcal: 2000, proteinG: 150, fatG: 65, carbsG: 180, fiberG: 28 },
    })
    .returning();
  if (!plan) throw new Error('plan insert failed');
  demoPlanId = plan.id;

  // A COACH-only coach in the same outlet, with no clients assigned: the demo client is not theirs.
  const [otherCoachUser] = await db
    .insert(schema.users)
    .values({
      email: 'coach-b@pilot.local',
      name: 'Coach B',
      locale: 'en',
      passwordHash: await hashPassword(COACH_PASSWORD),
    })
    .returning();
  if (!otherCoachUser) throw new Error('coach B insert failed');
  await db.insert(schema.memberships).values({
    userId: otherCoachUser.id,
    role: 'COACH',
    orgId,
    outletId: seeded.outletId,
  });
  await db.insert(schema.coaches).values({ userId: otherCoachUser.id });

  const [adminOnlyUser] = await db
    .insert(schema.users)
    .values({
      email: 'admin-only@pilot.local',
      name: 'Admin Only',
      locale: 'en',
      passwordHash: await hashPassword(COACH_PASSWORD),
    })
    .returning();
  if (!adminOnlyUser) throw new Error('admin insert failed');
  await db
    .insert(schema.memberships)
    .values({ userId: adminOnlyUser.id, role: 'ORG_ADMIN', orgId });

  // Second org + outlet + client — must never appear in the pilot coach's roster.
  const [otherOrg] = await db
    .insert(schema.organizations)
    .values({ name: 'Other Gym Chain' })
    .returning();
  if (!otherOrg) throw new Error('other org insert failed');
  const [otherOutlet] = await db
    .insert(schema.outlets)
    .values({ orgId: otherOrg.id, name: 'Other Branch', timezone: 'Asia/Karachi' })
    .returning();
  if (!otherOutlet) throw new Error('other outlet insert failed');
  const [otherClient] = await db
    .insert(schema.clients)
    .values({ outletId: otherOutlet.id, name: 'Secret Other Client', sex: 'F', status: 'active' })
    .returning();
  if (!otherClient) throw new Error('other client insert failed');
  otherOrgClientId = otherClient.id;

  // That org's coach holds COACH and an org-wide ORG_ADMIN.
  const [otherAdminUser] = await db
    .insert(schema.users)
    .values({
      email: 'admin@other.local',
      name: 'Other Admin',
      locale: 'en',
      passwordHash: await hashPassword(COACH_PASSWORD),
    })
    .returning();
  if (!otherAdminUser) throw new Error('other admin insert failed');
  await db.insert(schema.memberships).values([
    { userId: otherAdminUser.id, role: 'COACH', orgId: otherOrg.id, outletId: otherOutlet.id },
    { userId: otherAdminUser.id, role: 'ORG_ADMIN', orgId: otherOrg.id },
  ]);
  const [otherCoach] = await db
    .insert(schema.coaches)
    .values({ userId: otherAdminUser.id })
    .returning();
  if (!otherCoach) throw new Error('other coach insert failed');
  await db.insert(schema.coachAssignments).values({
    coachId: otherCoach.id,
    clientId: otherClient.id,
    outletId: otherOutlet.id,
  });
  const [otherPlan] = await db
    .insert(schema.mealPlans)
    .values({
      clientId: otherClient.id,
      coachId: otherCoach.id,
      outletId: otherOutlet.id,
      version: 1,
      status: 'DRAFT',
      targets: { kcal: 1800, proteinG: 120, fatG: 60, carbsG: 170, fiberG: 25 },
    })
    .returning();
  if (!otherPlan) throw new Error('other plan insert failed');
  otherOrgPlanId = otherPlan.id;

  app = buildApp({
    db,
    manifest,
    env: { JWT_ACCESS_SECRET: JWT_SECRET, AI_MODE: 'fallback' },
  });

  const login = async (email: string) => {
    const res = await app.request('/v1/auth/login', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY,
      },
      body: JSON.stringify({ email, password: COACH_PASSWORD }),
    });
    return ((await res.json()) as { accessToken: string }).accessToken;
  };
  accessToken = await login('coach@pilot.local');
  otherCoachToken = await login('coach-b@pilot.local');
  otherOrgAdminToken = await login('admin@other.local');
  adminOnlyToken = await login('admin-only@pilot.local');
});

/** Every GET the web client-route prefetch helpers (apps/web/lib/prefetch-client.ts) make. */
const clientRouteReads = (clientId = demoClientId, planId = demoPlanId) => [
  `/v1/clients/${clientId}`,
  `/v1/clients/${clientId}/vitals`,
  `/v1/clients/${clientId}/check-ins`,
  `/v1/clients/${clientId}/progress`,
  `/v1/clients/${clientId}/meal-plans`,
  `/v1/meal-plans/${planId}`,
  `/v1/meal-plans/${planId}/drift`,
  `/v1/meal-plans/${planId}/diff`,
];

/** A problem body without its per-request id, to compare two answers. */
const problemOf = async (res: Response) => {
  const { requestId: _requestId, ...rest } = (await res.json()) as Record<string, unknown>;
  return rest;
};

describe('tenant isolation', () => {
  it('listClients never returns clients from another organization', async () => {
    const res = await app.request('/v1/clients', {
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { items: { name: string }[] };
    expect(body.items.some((i) => i.name === 'Secret Other Client')).toBe(false);
    expect(body.items.some((i) => i.name === 'Adnan (Demo)')).toBe(true);
  });

  it('module-level listClients filters by org when orgWide', async () => {
    const orgWideScope = (ofOrg: string) => {
      const scope = resolveClientScope(
        {
          coachId: null,
          orgId: ofOrg,
          actor: {
            userId: 'x',
            roles: ['ORG_ADMIN'],
            scope: {
              userId: 'x',
              orgId: ofOrg,
              orgWide: true,
              outletIds: [],
              assignedClientIds: [],
            },
          },
        },
        'all',
      );
      if (!scope.ok) throw new Error('scope refused');
      return scope.value;
    };
    const items = await listClients(db, { scope: orgWideScope(orgId) });
    expect(items.some((i) => i.name === 'Secret Other Client')).toBe(false);

    const [other] = await db
      .select({ id: schema.organizations.id })
      .from(schema.organizations)
      .where(eq(schema.organizations.name, 'Other Gym Chain'))
      .limit(1);
    if (!other) throw new Error('other org missing');
    const foreign = await listClients(db, { scope: orgWideScope(other.id) });
    expect(foreign.some((i) => i.name === 'Secret Other Client')).toBe(true);
    expect(foreign.some((i) => i.name === 'Adnan (Demo)')).toBe(false);
  });

  it('tenant registry returns the seeded org manifest by orgId', async () => {
    const fromDb = await getManifestForOrg(db, orgId);
    expect(fromDb?.slug).toBe('pilot');
    expect(fromDb?.branding.appName).toBe(manifest.branding.appName);
  });

  it('answers 404 to another coach on every read the client routes prefetch, with no body leak', async () => {
    for (const url of clientRouteReads()) {
      const own = await app.request(url, { headers: { authorization: `Bearer ${accessToken}` } });
      expect(own.status, url).toBe(200);
      const res = await app.request(url, {
        headers: { authorization: `Bearer ${otherCoachToken}` },
      });
      expect(res.status, url).toBe(404);
      expect(await res.text(), url).not.toContain('Adnan');
    }
  });

  it("another organization's client is not found on every read the client routes prefetch", async () => {
    const missing = clientRouteReads(crypto.randomUUID(), crypto.randomUUID());
    const pairs = [
      { bearer: otherOrgAdminToken, urls: clientRouteReads(), own: accessToken },
      {
        bearer: accessToken,
        urls: clientRouteReads(otherOrgClientId, otherOrgPlanId),
        own: otherOrgAdminToken,
      },
    ];
    for (const { bearer, urls, own } of pairs) {
      for (const [i, url] of urls.entries()) {
        const owner = await app.request(url, { headers: { authorization: `Bearer ${own}` } });
        expect(owner.status, url).toBe(200);
        const res = await app.request(url, { headers: { authorization: `Bearer ${bearer}` } });
        expect(res.status, url).toBe(404);
        const absent = await app.request(missing[i] ?? '', {
          headers: { authorization: `Bearer ${bearer}` },
        });
        expect(await problemOf(res), url).toEqual(await problemOf(absent));
      }
    }
  });

  it('checks a plan for its own coach only, and answers others as for a missing one', async () => {
    const [plan] = await db
      .select({ generationId: schema.mealPlans.generationId })
      .from(schema.mealPlans)
      .where(eq(schema.mealPlans.id, demoPlanId));
    if (!plan) throw new Error('demo plan missing');
    const [food] = await db.select({ id: schema.foods.id }).from(schema.foods).limit(1);
    if (!food) throw new Error('seed has no food');
    const check = (bearer: string, planId: string) =>
      app.request(`/v1/meal-plans/${planId}/check`, {
        method: 'POST',
        headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          ops: [
            {
              op: 'add',
              day: 1,
              mealIndex: 0,
              mealSlot: 'breakfast',
              foodId: food.id,
              portionGrams: 50,
            },
          ],
        }),
      });
    expect((await check(accessToken, demoPlanId)).status).toBe(200);
    for (const [bearer, planId] of [
      [otherCoachToken, demoPlanId],
      [otherOrgAdminToken, demoPlanId],
      [accessToken, otherOrgPlanId],
    ] as const) {
      const res = await check(bearer, planId);
      expect(res.status).toBe(404);
      expect(await problemOf(res)).toEqual(
        await problemOf(await check(bearer, crypto.randomUUID())),
      );
    }
  });

  it('changes the snacks of a plan and starts a new draft for its own coach only, and answers others as for a missing one', async () => {
    const [before] = await db
      .select()
      .from(schema.mealPlans)
      .where(eq(schema.mealPlans.id, demoPlanId));
    for (const [path, body] of [
      ['snacks', { mealCount: 4, shown: [] }],
      ['snacks/remove', { mealCount: 4, mealIndex: 2, shown: [] }],
      ['draft', {}],
    ] as const) {
      const change = (bearer: string, planId: string) =>
        app.request(`/v1/meal-plans/${planId}/${path}`, {
          method: 'POST',
          headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
          body: JSON.stringify(body),
        });
      expect([409, 422]).toContain((await change(accessToken, demoPlanId)).status);
      for (const [bearer, planId] of [
        [otherCoachToken, demoPlanId],
        [otherOrgAdminToken, demoPlanId],
        [accessToken, otherOrgPlanId],
      ] as const) {
        const res = await change(bearer, planId);
        expect(res.status).toBe(404);
        expect(await problemOf(res)).toEqual(
          await problemOf(await change(bearer, crypto.randomUUID())),
        );
      }
    }
    const [after] = await db
      .select()
      .from(schema.mealPlans)
      .where(eq(schema.mealPlans.id, demoPlanId));
    expect(after).toEqual(before);
  });

  it('another organization cannot read or re-run a check-in, and its readings stay unchanged', async () => {
    const [checkIn] = await db
      .select()
      .from(schema.checkIns)
      .where(eq(schema.checkIns.clientId, demoClientId))
      .limit(1);
    if (!checkIn) throw new Error('seed missing a check-in');
    const vitalsCount = async () => {
      const [row] = await db
        .select({ n: count() })
        .from(schema.vitals)
        .where(eq(schema.vitals.clientId, demoClientId));
      return row?.n;
    };
    const vitalsBefore = await vitalsCount();
    const url = `/v1/check-ins/${checkIn.id}`;
    const absent = `/v1/check-ins/${crypto.randomUUID()}`;
    for (const bearer of [otherOrgAdminToken, otherCoachToken]) {
      const auth = { authorization: `Bearer ${bearer}` };
      const read = await app.request(url, { headers: auth });
      expect(read.status).toBe(404);
      expect(await problemOf(read)).toEqual(
        await problemOf(await app.request(absent, { headers: auth })),
      );
      const patch = await app.request(url, {
        method: 'PATCH',
        headers: { ...auth, 'content-type': 'application/json' },
        body: JSON.stringify({ vitals: { weightKg: 99, bpSystolic: null }, adherenceRating: 1 }),
      });
      expect(patch.status).toBe(404);
    }
    const [after] = await db
      .select()
      .from(schema.checkIns)
      .where(eq(schema.checkIns.id, checkIn.id));
    // The whole row: adherence, notes, engine output and the linked vitals row.
    expect(after).toEqual(checkIn);
    expect(await vitalsCount()).toBe(vitalsBefore);
  });

  it('gives meal naming instructions to their own coach only', async () => {
    const url = '/v1/me/meal-instructions';
    const send = (bearer: string | null, body?: Record<string, string>) =>
      app.request(url, {
        method: body === undefined ? 'GET' : 'PUT',
        headers: {
          'content-type': 'application/json',
          ...(bearer === null ? {} : { authorization: `Bearer ${bearer}` }),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    const wordsOf = async (bearer: string) => {
      const res = await send(bearer);
      expect(res.status).toBe(200);
      const { instructions } = (await res.json()) as { instructions: { plainText: string } | null };
      return instructions?.plainText ?? null;
    };

    for (const [bearer, status] of [
      [null, 401],
      [adminOnlyToken, 403],
    ] as const) {
      expect((await send(bearer)).status).toBe(status);
      expect((await send(bearer, { text: 'Not theirs' })).status).toBe(status);
    }

    expect((await send(accessToken, { text: 'First coach' })).status).toBe(200);
    expect(await wordsOf(otherCoachToken)).toBeNull();
    expect(await wordsOf(otherOrgAdminToken)).toBeNull();

    expect((await send(otherCoachToken, { text: 'Second coach', coachId })).status).toBe(200);
    expect(await wordsOf(accessToken)).toBe('First coach');
    expect(await wordsOf(otherCoachToken)).toBe('Second coach');
    expect(await wordsOf(otherOrgAdminToken)).toBeNull();
  });

  it('public config resolves by slug from the registry', async () => {
    const res = await app.request('/v1/config/public?slug=pilot');
    expect(res.status).toBe(200);
    const body = (await res.json()) as { appName: string };
    expect(body.appName).toBe(manifest.branding.appName);
  });
});
