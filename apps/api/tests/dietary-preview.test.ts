import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { count, eq, inArray, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { TOKEN_TRANSPORT_BODY, TOKEN_TRANSPORT_HEADER } from '@gymos/core';
import type * as Rbac from '@gymos/core/rbac';
import { schema as s, seed, type Db, type SeedResult } from '@gymos/db';
import { hashPassword, resetPrincipalCache } from '@gymos/modules/identity';
import { writeDietaryProfileTx } from '@gymos/modules/nutrition';
import {
  resetManifestCache,
  resetRegistryCache,
  tenantManifestSchema,
} from '@gymos/modules/tenancy';
import { buildApp, type App } from '../src/app';
import { dietaryPreviewResponse, planDriftResponse } from '../src/schemas';
import { SIGNATURE_PNG } from './signature-png';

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
const PASSWORD = 'dietary-preview-test-password';
const TARGETS = { kcal: 2000, proteinG: 150, fatG: 60, carbsG: 200, fiberG: 30 };
const MACROS = { kcal: 500, proteinG: 30, fatG: 15, carbsG: 50 };
const EGG = [{ type: 'ALLERGY_SEVERE', code: 'allergen:egg' }];
const PEANUT = [{ type: 'ALLERGY_SEVERE', code: 'allergen:peanut' }];
const VEGAN = [{ type: 'RELIGIOUS', code: 'religious:vegan' }];

const manifest = tenantManifestSchema.parse(
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '../../../infra/tenants/pilot.json'), 'utf8'),
  ),
);

let app: App;
let db: Db;
let seeded: SeedResult;
/** A vegan food without allergens, and one tagged egg but not peanut, which is not vegan. */
let plain = { id: '', name: '' };
let egg = { id: '', name: '' };
/** The seeded coach: COACH and org-wide ORG_ADMIN, assigned the demo client. */
let tokenCoach = '';
/** A COACH-only coach in the same outlet, assigned one client of their own. */
let tokenOtherCoach = '';
/** The org-wide admin and coach of another organization. */
let tokenOtherOrg = '';
/** An ORG_ADMIN with no coach profile. */
let tokenAdmin = '';
let otherCoachClientId = '';
let otherOrgClientId = '';

const addUser = async (
  email: string,
  memberships: { role: 'COACH' | 'ORG_ADMIN'; orgId: string; outletId?: string }[],
  withCoach = true,
) => {
  const [user] = await db
    .insert(s.users)
    .values({ email, name: email, locale: 'en', passwordHash: await hashPassword(PASSWORD) })
    .returning();
  if (!user) throw new Error('user insert failed');
  await db.insert(s.memberships).values(memberships.map((m) => ({ userId: user.id, ...m })));
  if (!withCoach) return null;
  const [coach] = await db.insert(s.coaches).values({ userId: user.id }).returning();
  if (!coach) throw new Error('coach insert failed');
  return coach.id;
};

const addClient = async (name: string, outletId: string, coachId: string) => {
  const [client] = await db.insert(s.clients).values({ outletId, name, sex: 'F' }).returning();
  if (!client) throw new Error('client insert failed');
  await db.insert(s.coachAssignments).values({ coachId, clientId: client.id, outletId });
  return client.id;
};

/** A plan with a plain item on day 1 and an egg item at dinner on day 2; returns the egg item. */
const addPlan = async (
  clientId: string,
  coachId: string,
  version: number,
  status: 'PUBLISHED' | 'DRAFT' | 'SUPERSEDED',
) => {
  const [client] = await db
    .select({ outletId: s.clients.outletId })
    .from(s.clients)
    .where(eq(s.clients.id, clientId));
  if (!client) throw new Error('client missing');
  const [plan] = await db
    .insert(s.mealPlans)
    .values({ clientId, coachId, outletId: client.outletId, version, status, targets: TARGETS })
    .returning();
  if (!plan) throw new Error('plan insert failed');
  const item = (day: number, mealIndex: number, foodId: string) => ({
    planId: plan.id,
    day,
    mealIndex,
    mealSlot: mealIndex === 0 ? ('lunch' as const) : ('dinner' as const),
    mealName: mealIndex === 0 ? 'Lunch' : 'Dinner',
    foodId,
    portionGrams: 100,
    macros: MACROS,
  });
  const [, eggItem] = await db
    .insert(s.mealPlanItems)
    .values([item(1, 0, plain.id), item(2, 1, egg.id)])
    .returning();
  if (!eggItem) throw new Error('item insert failed');
  return { planId: plan.id, eggItemId: eggItem.id };
};

/** A client of the seeded coach with an old superseded version, the live v2 and a draft v3. */
const addLiveClient = async (name: string) => {
  const clientId = await addClient(name, seeded.outletId, seeded.coachId);
  await addPlan(clientId, seeded.coachId, 1, 'SUPERSEDED');
  const live = await addPlan(clientId, seeded.coachId, 2, 'PUBLISHED');
  await addPlan(clientId, seeded.coachId, 3, 'DRAFT');
  return { clientId, ...live };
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

const send = (token: string, method: string, url: string, body?: unknown) =>
  app.request(url, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

const previewUrl = (clientId: string) => `/v1/clients/${clientId}/dietary-profile/preview`;
const preview = (token: string, clientId: string, restrictions: unknown[]) =>
  send(token, 'POST', previewUrl(clientId), { restrictions });
const save = (clientId: string, restrictions: unknown[]) =>
  send(tokenCoach, 'PUT', `/v1/clients/${clientId}/dietary-profile`, { restrictions });

const okJson = async (res: Response) => {
  expect(res.status, await res.clone().text()).toBe(200);
  return (await res.json()) as unknown;
};

/** A problem body without its per-request id, to compare two answers. */
const problemOf = async (res: Response) => {
  const { requestId: _requestId, ...rest } = (await res.json()) as Record<string, unknown>;
  return rest;
};

const statusOf = async (planId: string) =>
  (
    await db
      .select({ status: s.mealPlans.status })
      .from(s.mealPlans)
      .where(eq(s.mealPlans.id, planId))
  )[0]?.status;

/** Everything a dietary save writes for one client, and the tables it writes without a client column. */
const snapshot = async (clientId: string) => {
  const profiles = await db
    .select()
    .from(s.clientDietaryProfiles)
    .where(eq(s.clientDietaryProfiles.clientId, clientId));
  return JSON.stringify({
    profiles,
    restrictions:
      profiles.length === 0
        ? []
        : await db
            .select()
            .from(s.dietaryRestrictions)
            .where(
              inArray(
                s.dietaryRestrictions.profileId,
                profiles.map((p) => p.id),
              ),
            ),
    plans: await db.select().from(s.mealPlans).where(eq(s.mealPlans.clientId, clientId)),
    notifications: await db.select({ n: count() }).from(s.notifications),
    audit: await db.select({ n: count() }).from(s.auditLog),
  });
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
  const food = async (where: ReturnType<typeof sql>) => {
    const [row] = await db
      .select({ id: s.foods.id, name: s.foods.name })
      .from(s.foods)
      .where(where)
      .limit(1);
    if (!row) throw new Error('seed lacks a food the tests need');
    return row;
  };
  plain = await food(
    sql`${s.foods.allergenTags} = '{}' and ${s.foods.dietaryFlags}->>'vegan' = 'true'`,
  );
  egg = await food(
    sql`'egg' = any(${s.foods.allergenTags}) and not 'peanut' = any(${s.foods.allergenTags})`,
  );

  const { orgId, outletId } = seeded;
  const otherCoachId = await addUser('coach-b@pilot.local', [{ role: 'COACH', orgId, outletId }]);
  if (otherCoachId === null) throw new Error('coach b missing');
  otherCoachClientId = await addClient('Coach B client', outletId, otherCoachId);
  await addPlan(otherCoachClientId, otherCoachId, 1, 'PUBLISHED');
  await addUser('admin-only@pilot.local', [{ role: 'ORG_ADMIN', orgId }], false);

  const [otherOrg] = await db.insert(s.organizations).values({ name: 'Other Chain' }).returning();
  if (!otherOrg) throw new Error('org insert failed');
  const [otherOutlet] = await db
    .insert(s.outlets)
    .values({ orgId: otherOrg.id, name: 'Other Branch', timezone: 'Asia/Karachi' })
    .returning();
  if (!otherOutlet) throw new Error('outlet insert failed');
  const otherOrgCoachId = await addUser('admin@other.local', [
    { role: 'COACH', orgId: otherOrg.id, outletId: otherOutlet.id },
    { role: 'ORG_ADMIN', orgId: otherOrg.id },
  ]);
  if (otherOrgCoachId === null) throw new Error('other org coach missing');
  otherOrgClientId = await addClient('Other org client', otherOutlet.id, otherOrgCoachId);
  await addPlan(otherOrgClientId, otherOrgCoachId, 1, 'PUBLISHED');

  app = buildApp({ db, manifest, env: { JWT_ACCESS_SECRET: JWT_SECRET, AI_MODE: 'fallback' } });
  tokenCoach = await login('coach@pilot.local');
  tokenOtherCoach = await login('coach-b@pilot.local');
  tokenOtherOrg = await login('admin@other.local');
  tokenAdmin = await login('admin-only@pilot.local');
});

describe('POST /v1/clients/{clientId}/dietary-profile/preview', () => {
  it('names the live version and each conflicting item for a change that flags it', async () => {
    const live = await addLiveClient('Flags client');
    const body = await okJson(await preview(tokenCoach, live.clientId, EGG));
    // parse() drops keys the schema doesn't document, so equality also rules out extra fields.
    expect(dietaryPreviewResponse.parse(body)).toEqual(body);
    expect(body).toEqual({
      planFlagged: true,
      plan: { id: live.planId, version: 2 },
      conflicts: [
        {
          itemId: live.eggItemId,
          foodId: egg.id,
          foodName: egg.name,
          day: 2,
          mealIndex: 1,
          allergen: 'egg',
        },
      ],
      ruleConflicts: [],
    });
  });

  it('names each item that breaks a food rule, apart from the allergens', async () => {
    const live = await addLiveClient('Vegan client');
    const eggItem = {
      itemId: live.eggItemId,
      foodId: egg.id,
      foodName: egg.name,
      day: 2,
      mealIndex: 1,
    };
    const body = await okJson(await preview(tokenCoach, live.clientId, VEGAN));
    expect(dietaryPreviewResponse.parse(body)).toEqual(body);
    expect(body).toEqual({
      planFlagged: true,
      plan: { id: live.planId, version: 2 },
      conflicts: [],
      ruleConflicts: [{ ...eggItem, rule: 'vegan' }],
    });
    expect(await okJson(await preview(tokenCoach, live.clientId, [...EGG, ...VEGAN]))).toEqual({
      planFlagged: true,
      plan: { id: live.planId, version: 2 },
      conflicts: [{ ...eggItem, allergen: 'egg' }],
      ruleConflicts: [{ ...eggItem, rule: 'vegan' }],
    });
  });

  it.each([
    ['a food rule', VEGAN, { code: 'FOOD_RULE_BROKEN', rule: 'vegan' }],
    [
      'an allergy and a food rule',
      [...VEGAN, ...EGG],
      { code: 'RESTRICTED_FOOD_PRESENT', allergen: 'egg' },
    ],
  ])('holds the live plan for %s, and the notice says why', async (name, restrictions, why) => {
    const live = await addLiveClient(`Held for ${name}`);
    expect(await okJson(await save(live.clientId, restrictions))).toMatchObject({
      planFlagged: true,
    });
    expect(await statusOf(live.planId)).toBe('NEEDS_REVIEW');
    const notices = await db
      .select({ payload: s.notifications.payload })
      .from(s.notifications)
      .where(sql`${s.notifications.payload}->>'planId' = ${live.planId}`);
    expect(notices).toEqual([
      {
        payload: {
          clientId: live.clientId,
          planId: live.planId,
          violation: { ...why, foodId: egg.id },
        },
      },
    ]);
  });

  it('names the live version and no conflicts for a change that does not flag it', async () => {
    const live = await addLiveClient('Clear client');
    const body = await okJson(await preview(tokenCoach, live.clientId, PEANUT));
    expect(dietaryPreviewResponse.parse(body)).toEqual(body);
    expect(body).toEqual({
      planFlagged: false,
      plan: { id: live.planId, version: 2 },
      conflicts: [],
      ruleConflicts: [],
    });
  });

  it('answers no plan for a client without a live version, whatever its draft holds', async () => {
    const clientId = await addClient('Draft-only client', seeded.outletId, seeded.coachId);
    await addPlan(clientId, seeded.coachId, 1, 'DRAFT');
    const body = await okJson(await preview(tokenCoach, clientId, EGG));
    expect(dietaryPreviewResponse.parse(body)).toEqual(body);
    expect(body).toEqual({ planFlagged: false, plan: null, conflicts: [], ruleConflicts: [] });
  });

  it('writes nothing: the profile, the plan status, notifications and the audit log stay as they were', async () => {
    const live = await addLiveClient('Untouched client');
    expect((await save(live.clientId, PEANUT)).status).toBe(200);
    const before = await snapshot(live.clientId);
    expect(
      ((await okJson(await preview(tokenCoach, live.clientId, EGG))) as { planFlagged: boolean })
        .planFlagged,
    ).toBe(true);
    expect(await snapshot(live.clientId)).toBe(before);
    expect(await statusOf(live.planId)).toBe('PUBLISHED');
  });

  it('agrees with the save of the same body, flagged or not', async () => {
    for (const [restrictions, flagged] of [
      [PEANUT, false],
      [EGG, true],
      [VEGAN, true],
    ] as const) {
      const live = await addLiveClient(`Agree client ${restrictions[0]?.code}`);
      const previewed = dietaryPreviewResponse.parse(
        await okJson(await preview(tokenCoach, live.clientId, [...restrictions])),
      );
      const saved = (await okJson(await save(live.clientId, [...restrictions]))) as {
        planFlagged: boolean;
      };
      expect(previewed.planFlagged).toBe(flagged);
      expect(saved.planFlagged).toBe(previewed.planFlagged);
      expect(previewed.plan?.id).toBe(live.planId);
      expect(await statusOf(live.planId)).toBe(flagged ? 'NEEDS_REVIEW' : 'PUBLISHED');
    }
  });

  it('agrees with the save of a body that removes every restriction from a profile that flags the live plan', async () => {
    const live = await addLiveClient('Remove-all client');
    // Stored without the save's re-check, so the live plan stays PUBLISHED under a profile it conflicts with.
    await writeDietaryProfileTx(
      db,
      { userId: seeded.coachUserId, outletId: seeded.outletId },
      live.clientId,
      [{ type: 'ALLERGY_SEVERE', code: 'allergen:egg' }],
    );
    // The drift's allergen check reads the stored profile: the live plan conflicts with it.
    const drift = planDriftResponse.parse(
      await okJson(await send(tokenCoach, 'GET', `/v1/meal-plans/${live.planId}/drift`)),
    );
    expect(drift.allergens.conflicts.map((c) => c.itemId)).toEqual([live.eggItemId]);
    const previewed = dietaryPreviewResponse.parse(
      await okJson(await preview(tokenCoach, live.clientId, [])),
    );
    const saved = (await okJson(await save(live.clientId, []))) as { planFlagged: boolean };
    expect(saved.planFlagged).toBe(previewed.planFlagged);
    expect(previewed).toEqual({
      planFlagged: false,
      plan: { id: live.planId, version: 2 },
      conflicts: [],
      ruleConflicts: [],
    });
    expect(await statusOf(live.planId)).toBe('PUBLISHED');
  });

  it('agrees with the save for a client without a live version', async () => {
    const clientId = await addClient('No-live agree client', seeded.outletId, seeded.coachId);
    const draft = await addPlan(clientId, seeded.coachId, 1, 'DRAFT');
    const previewed = dietaryPreviewResponse.parse(
      await okJson(await preview(tokenCoach, clientId, EGG)),
    );
    const saved = (await okJson(await save(clientId, EGG))) as { planFlagged: boolean };
    expect(saved.planFlagged).toBe(previewed.planFlagged);
    expect(previewed).toEqual({ planFlagged: false, plan: null, conflicts: [], ruleConflicts: [] });
    expect(await statusOf(draft.planId)).toBe('DRAFT');
  });

  it("answers another coach's client, another organization's and a missing one the same 404", async () => {
    const live = await addLiveClient('Hidden client');
    const before = await snapshot(live.clientId);
    const missing = crypto.randomUUID();
    for (const [token, foreign] of [
      [tokenOtherCoach, live.clientId],
      [tokenOtherOrg, live.clientId],
      [tokenCoach, otherOrgClientId],
    ] as const) {
      const res = await preview(token, foreign, EGG);
      expect(res.status).toBe(404);
      const absent = await preview(token, missing, EGG);
      expect(absent.status).toBe(404);
      expect(await problemOf(res)).toEqual(await problemOf(absent));
    }
    // Each of them reaches a client of their own.
    expect((await preview(tokenOtherCoach, otherCoachClientId, EGG)).status).toBe(200);
    expect((await preview(tokenOtherOrg, otherOrgClientId, EGG)).status).toBe(200);
    expect(await snapshot(live.clientId)).toBe(before);
  });

  // No real role reads a client's profile without also saving it (authorizeClient passes no outlet,
  // so outlet-scoped roles reach no client), so `can` refuses dietary.write alone.
  it('answers 404 without dietary.write, though dietary.read still reads the profile', async () => {
    const live = await addLiveClient('Write grant client');
    try {
      denied.add('dietary.write');
      const read = await send(tokenCoach, 'GET', `/v1/clients/${live.clientId}/dietary-profile`);
      expect(read.status).toBe(200);
      const res = await preview(tokenCoach, live.clientId, EGG);
      expect(res.status).toBe(404);
      expect(await problemOf(res)).toEqual(
        await problemOf(await preview(tokenCoach, crypto.randomUUID(), EGG)),
      );
    } finally {
      denied.clear();
    }
  });

  it('needs a coach account, as the save does', async () => {
    const live = await addLiveClient('Admin client');
    const saved = await send(tokenAdmin, 'PUT', `/v1/clients/${live.clientId}/dietary-profile`, {
      restrictions: EGG,
    });
    expect(saved.status).toBe(403);
    const res = await preview(tokenAdmin, live.clientId, EGG);
    expect(res.status).toBe(403);
    expect(await problemOf(res)).toEqual(await problemOf(saved));
  });
});

describe('PUT /v1/clients/{clientId}/dietary-profile with the version it was made from', () => {
  const saveFrom = (clientId: string, version: number, restrictions: unknown[]) =>
    send(tokenCoach, 'PUT', `/v1/clients/${clientId}/dietary-profile`, { restrictions, version });
  const versionIn = async (res: Response) =>
    ((await okJson(res)) as { profile: { version: number } }).profile.version;

  it('saves from the current version, and refuses an older one without writing anything', async () => {
    const live = await addLiveClient('Version client');
    expect(await versionIn(await saveFrom(live.clientId, 0, PEANUT))).toBe(1);
    expect(await versionIn(await saveFrom(live.clientId, 1, []))).toBe(2);
    const before = await snapshot(live.clientId);
    for (const version of [0, 1, 3]) {
      const res = await saveFrom(live.clientId, version, EGG);
      expect(res.status).toBe(409);
      expect(await res.json()).toMatchObject({ code: 'DIETARY_PROFILE_CHANGED' });
    }
    expect(await snapshot(live.clientId)).toBe(before);
    expect(await statusOf(live.planId)).toBe('PUBLISHED');
  });

  it.each([
    ['the first profile', 0],
    ['a later profile', 1],
  ])('saves one of two made from the same version: %s', async (name, version) => {
    const clientId = await addClient(`Two saves, ${name}`, seeded.outletId, seeded.coachId);
    if (version > 0) await okJson(await save(clientId, []));
    const both = await Promise.all([
      saveFrom(clientId, version, EGG),
      saveFrom(clientId, version, PEANUT),
    ]);
    expect(both.map((res) => res.status).sort()).toEqual([200, 409]);
    const profiles = await db
      .select({ version: s.clientDietaryProfiles.version })
      .from(s.clientDietaryProfiles)
      .where(eq(s.clientDietaryProfiles.clientId, clientId));
    expect(profiles).toHaveLength(version + 1);
  });

  it('refuses a save that waited while another one was stored', async () => {
    const clientId = await addClient('Late save client', seeded.outletId, seeded.coachId);
    await okJson(await save(clientId, []));
    const original = db.transaction.bind(db);
    const spy = vi.spyOn(db, 'transaction').mockImplementationOnce(async (run, config) => {
      await okJson(await saveFrom(clientId, 1, PEANUT));
      return original(run, config);
    });
    const late = await saveFrom(clientId, 1, EGG);
    spy.mockRestore();
    expect(late.status).toBe(409);
    expect(
      await okJson(await send(tokenCoach, 'GET', `/v1/clients/${clientId}/dietary-profile`)),
    ).toMatchObject({ profile: { version: 2, restrictions: PEANUT } });
  });

  it('stores nothing when the live plan could not be held, and holds it on the next try', async () => {
    const live = await addLiveClient('Failed hold client');
    const before = await snapshot(live.clientId);
    await db.execute(sql`
      create function refuse_notice() returns trigger language plpgsql
      as $$ begin raise exception 'no notice'; end $$
    `);
    await db.execute(sql`
      create trigger refuse_notice before insert on notifications
      for each row execute function refuse_notice()
    `);
    try {
      expect((await saveFrom(live.clientId, 0, VEGAN)).status).toBe(500);
    } finally {
      await db.execute(sql`drop trigger refuse_notice on notifications`);
      await db.execute(sql`drop function refuse_notice()`);
    }
    expect(await snapshot(live.clientId)).toBe(before);
    expect(await statusOf(live.planId)).toBe('PUBLISHED');

    const retry = await okJson(await saveFrom(live.clientId, 0, VEGAN));
    expect(retry).toMatchObject({ planFlagged: true, profile: { version: 1 } });
    expect(await statusOf(live.planId)).toBe('NEEDS_REVIEW');
  });

  it('saves without a version, as before', async () => {
    const clientId = await addClient('No version client', seeded.outletId, seeded.coachId);
    expect(await versionIn(await save(clientId, EGG))).toBe(1);
    expect(await versionIn(await save(clientId, PEANUT))).toBe(2);
  });
});

describe('GET /v1/meal-plans/{id}/drift with food rules', () => {
  it('names each item of a draft that breaks a food rule, apart from the allergens, as publish does', async () => {
    const clientId = await addClient('Drift rules client', seeded.outletId, seeded.coachId);
    const draft = await addPlan(clientId, seeded.coachId, 1, 'DRAFT');
    const driftOf = async () => {
      const body = await okJson(
        await send(tokenCoach, 'GET', `/v1/meal-plans/${draft.planId}/drift`),
      );
      expect(planDriftResponse.parse(body)).toEqual(body);
      return body;
    };
    const eggItem = {
      itemId: draft.eggItemId,
      foodId: egg.id,
      foodName: egg.name,
      day: 2,
      mealIndex: 1,
    };
    expect(await driftOf()).toMatchObject({ ruleConflicts: [], allergens: { conflicts: [] } });

    await okJson(await save(clientId, VEGAN));
    expect(await driftOf()).toMatchObject({
      ruleConflicts: [{ ...eggItem, rule: 'vegan' }],
      allergens: { conflicts: [] },
    });
    const refused = await send(tokenCoach, 'POST', `/v1/meal-plans/${draft.planId}/publish`, {
      reviewed: true,
      acknowledgeDrift: true,
    });
    expect(refused.status).toBe(422);
    expect(await refused.json()).toMatchObject({ code: 'FOOD_RULE_CONFLICT' });

    await okJson(await save(clientId, EGG));
    expect(await driftOf()).toMatchObject({
      ruleConflicts: [],
      allergens: { conflicts: [{ ...eggItem, allergen: 'egg' }] },
    });
  });

  it('names the food of a live plan that a food rule put on hold', async () => {
    const live = await addLiveClient('Held rules client');
    const saved = await okJson(await save(live.clientId, VEGAN));
    expect(saved).toMatchObject({ planFlagged: true });
    const drift = planDriftResponse.parse(
      await okJson(await send(tokenCoach, 'GET', `/v1/meal-plans/${live.planId}/drift`)),
    );
    expect(drift.ruleConflicts).toMatchObject([{ foodName: egg.name, rule: 'vegan' }]);
  });
});

describe('a food rule code the server does not know', () => {
  const UNKNOWN = [
    ['ALLERGY_SEVERE', 'allergen:peanuts'],
    ['ALLERGY_MILD', 'milk'],
    ['INTOLERANCE', 'allergen:Milk'],
    ['RELIGIOUS', 'religious:pescatarian'],
    ['DISLIKE', 'dislike:okra'],
    ['PREFERRED', 'preferred:rice'],
  ] as const;
  const STORED = [
    { type: 'ALLERGY_SEVERE' as const, code: 'allergen:peanuts', note: 'from a call' },
  ];

  const store = (clientId: string, restrictions: Parameters<typeof writeDietaryProfileTx>[3]) =>
    writeDietaryProfileTx(
      db,
      { userId: seeded.coachUserId, outletId: seeded.outletId },
      clientId,
      restrictions,
    );

  const expectRefused = async (res: Response, pointer: string, code: string) => {
    expect(res.status).toBe(422);
    const problem = await problemOf(res);
    expect(problem).toMatchObject({ code: 'VALIDATION_FAILED', errors: [{ pointer }] });
    expect(problem.detail).toContain(code);
  };

  it.each(UNKNOWN)('is refused in a save and a preview, and named: %s %s', async (type, code) => {
    const clientId = await addClient('Unknown code client', seeded.outletId, seeded.coachId);
    const before = await snapshot(clientId);
    const body = [...EGG, { type, code }];
    await expectRefused(await save(clientId, body), '#/restrictions/1/code', code);
    await expectRefused(await preview(tokenCoach, clientId, body), '#/restrictions/1/code', code);
    expect(await snapshot(clientId)).toBe(before);
  });

  it('is refused when a client is onboarded', async () => {
    const before = await db.select({ n: count() }).from(s.clients);
    const res = await send(tokenCoach, 'POST', '/v1/clients/onboard', {
      client: {
        name: 'Onboard unknown code',
        sex: 'F',
        heightCm: 165,
        activityLevel: 1.55,
        intake: { signaturePngBase64: SIGNATURE_PNG, signedAt: new Date().toISOString() },
      },
      vitals: { weightKg: 70 },
      goal: { preset: 'LOSE', rate: 'STANDARD', startWeightKg: 70, targetWeightKg: 65 },
      dietary: [...EGG, { type: 'ALLERGY_SEVERE', code: 'allergen:peanuts' }],
    });
    await expectRefused(res, '#/dietary/1/code', 'allergen:peanuts');
    expect(await db.select({ n: count() }).from(s.clients)).toEqual(before);
  });

  it('accepts every known kind of code', async () => {
    const clientId = await addClient('Known codes client', seeded.outletId, seeded.coachId);
    await okJson(
      await save(clientId, [
        ...EGG,
        ...VEGAN,
        { type: 'DISLIKE', code: `dislike:${egg.id}` },
        { type: 'PREFERRED', code: `preferred:${plain.id}` },
        { type: 'MEDICAL', code: 'medical:low-sodium' },
        { type: 'ETHICAL', code: 'ethical:cruelty-free' },
      ]),
    );
  });

  it('still saves when the client already has it, and keeps it', async () => {
    const clientId = await addClient('Stored code client', seeded.outletId, seeded.coachId);
    await store(clientId, STORED);
    await okJson(await preview(tokenCoach, clientId, [...STORED, ...EGG]));
    const saved = (await okJson(await save(clientId, [...STORED, ...EGG]))) as {
      profile: { restrictions: { code: string }[] };
    };
    expect(saved.profile.restrictions.map((r) => r.code)).toEqual([
      'allergen:peanuts',
      'allergen:egg',
    ]);
    await expectRefused(
      await save(clientId, [...STORED, { type: 'ALLERGY_SEVERE', code: 'allergen:eggs' }]),
      '#/restrictions/1/code',
      'allergen:eggs',
    );
  });

  it('is new again once the client no longer has it, and under another type', async () => {
    const clientId = await addClient('Removed code client', seeded.outletId, seeded.coachId);
    await store(clientId, STORED);
    await expectRefused(
      await save(clientId, [{ type: 'INTOLERANCE', code: 'allergen:peanuts' }]),
      '#/restrictions/0/code',
      'allergen:peanuts',
    );
    await okJson(await save(clientId, []));
    await expectRefused(await save(clientId, STORED), '#/restrictions/0/code', 'allergen:peanuts');
  });
});
