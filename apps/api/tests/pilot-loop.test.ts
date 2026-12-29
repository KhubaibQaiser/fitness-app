import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema, seed, type Db } from '@gymos/db';
import { hashPassword, resetPrincipalCache } from '@gymos/modules/identity';
import {
  resetManifestCache,
  resetRegistryCache,
  tenantManifestSchema,
  upsertTenantConfig,
} from '@gymos/modules/tenancy';
import { buildApp, type App } from '../src/app';

const JWT_SECRET = 'a-test-jwt-access-secret-that-is-long-enough';
const COACH_PASSWORD = 'pilot-coach-test-password';

let app: App;
let db: Db;
let accessToken = '';
/** Cookie header value: `gymos_refresh=…; gymos_access=…` (web session). */
let authCookies = '';
let demoClientId = '';

const manifest = tenantManifestSchema.parse(
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '../../../infra/tenants/pilot.json'), 'utf8'),
  ),
);

/** Collect `name=value` pairs from Set-Cookie (supports multiple cookies). */
const cookieHeaderFromResponse = (res: Response): string => {
  const headers = res.headers as Headers & { getSetCookie?: () => string[] };
  const lines =
    typeof headers.getSetCookie === 'function'
      ? headers.getSetCookie()
      : (() => {
          const single = res.headers.get('set-cookie');
          return single === null ? [] : [single];
        })();
  return lines
    .map((line) => line.split(';')[0]?.trim() ?? '')
    .filter((pair) => pair.includes('='))
    .join('; ');
};

/** The access JWT from the `gymos_access` Set-Cookie: this suite signs in as web, with no body tokens. */
const accessCookie = (res: Response): string => {
  const pair = cookieHeaderFromResponse(res)
    .split('; ')
    .find((p) => p.startsWith('gymos_access='));
  if (pair === undefined) throw new Error('no gymos_access cookie in the response');
  return pair.slice('gymos_access='.length);
};

const req = async (
  pathName: string,
  init: RequestInit & { json?: unknown } = {},
): Promise<Response> => {
  const headers = new Headers(init.headers);
  if (accessToken) headers.set('authorization', `Bearer ${accessToken}`);
  if (authCookies) {
    headers.set('cookie', authCookies);
    headers.set('sec-fetch-site', 'same-origin');
  }
  if (init.json !== undefined) headers.set('content-type', 'application/json');
  return await app.request(pathName, {
    ...init,
    ...(init.json !== undefined ? { body: JSON.stringify(init.json) } : {}),
    headers,
  });
};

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
  demoClientId = seeded.demoClientId;
  app = buildApp({
    db,
    manifest,
    env: {
      JWT_ACCESS_SECRET: JWT_SECRET,
      AI_MODE: 'fallback',
    },
  });
});

describe('auth (JWT + refresh)', () => {
  it('blocks /v1 without an access token', async () => {
    const res = await req('/v1/me');
    expect(res.status).toBe(401);
    const body = (await res.json()) as { code: string };
    expect(body.code).toBe('AUTH_REQUIRED');
  });

  it('rejects bad credentials and accepts email + password', async () => {
    const bad = await req('/v1/auth/login', {
      method: 'POST',
      json: { email: 'coach@pilot.local', password: 'wrong-password' },
    });
    expect(bad.status).toBe(401);

    const good = await req('/v1/auth/login', {
      method: 'POST',
      json: { email: 'coach@pilot.local', password: COACH_PASSWORD },
    });
    expect(good.status).toBe(200);
    const body = (await good.json()) as { expiresIn: number; me: { name: string } };
    expect(body.expiresIn).toBeGreaterThan(60);
    expect(body.me.name).toBe('Pilot Coach');
    accessToken = accessCookie(good);
    expect(accessToken.length).toBeGreaterThan(20);
    const setCookie = cookieHeaderFromResponse(good);
    expect(setCookie).toContain('gymos_refresh=');
    expect(setCookie).toContain('gymos_access=');
    const rawCookies =
      typeof (good.headers as Headers & { getSetCookie?: () => string[] }).getSetCookie ===
      'function'
        ? (good.headers as Headers & { getSetCookie: () => string[] }).getSetCookie()
        : [good.headers.get('set-cookie') ?? ''];
    expect(rawCookies.some((c) => c.includes('HttpOnly'))).toBe(true);
    authCookies = setCookie;
  });

  it('authenticates /v1/me with gymos_access cookie alone (no Bearer)', async () => {
    const savedBearer = accessToken;
    accessToken = '';
    const res = await req('/v1/me');
    expect(res.status).toBe(200);
    const body = (await res.json()) as { name: string };
    expect(body.name).toBe('Pilot Coach');
    accessToken = savedBearer;
  });

  it('serves /v1/me once authenticated', async () => {
    const res = await req('/v1/me');
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      name: string;
      roles: string[];
      locale: string;
      currencyPref: string;
      unitPrefs: { weight: string; height: string; length: string };
      defaultCountry: string;
    };
    expect(body.name).toBe('Pilot Coach');
    expect(body.roles).toContain('COACH');
    expect(body.locale).toBe('en');
    expect(body.currencyPref).toBe('PKR');
    expect(body.unitPrefs).toEqual({ weight: 'kg', height: 'ft_in', length: 'in' });
    expect(body.defaultCountry).toBe('PK');
  });

  it('patches locale and currency prefs on /v1/me', async () => {
    const patched = await req('/v1/me', {
      method: 'PATCH',
      json: { locale: 'ur', currencyPref: 'USD' },
    });
    expect(patched.status).toBe(200);
    const body = (await patched.json()) as { locale: string; currencyPref: string };
    expect(body.locale).toBe('ur');
    expect(body.currencyPref).toBe('USD');

    const again = await req('/v1/me');
    expect(again.status).toBe(200);
    const me = (await again.json()) as { locale: string; currencyPref: string };
    expect(me.locale).toBe('ur');
    expect(me.currencyPref).toBe('USD');
  });

  it('patches granular unit prefs on /v1/me', async () => {
    const patched = await req('/v1/me', {
      method: 'PATCH',
      json: { unitPrefs: { weight: 'lb', height: 'ft_in', length: 'in' } },
    });
    expect(patched.status).toBe(200);
    const body = (await patched.json()) as {
      unitPrefs: { weight: string; height: string; length: string };
      unitPref: string;
    };
    expect(body.unitPrefs.weight).toBe('lb');
    expect(body.unitPref).toBe('imperial');
  });

  it('rotates refresh tokens', async () => {
    const res = await req('/v1/auth/refresh', { method: 'POST', json: {} });
    expect(res.status).toBe(200);
    accessToken = accessCookie(res);
    expect(accessToken.length).toBeGreaterThan(20);
    const setCookie = cookieHeaderFromResponse(res);
    expect(setCookie).toContain('gymos_refresh=');
    expect(setCookie).toContain('gymos_access=');
    if (setCookie) authCookies = setCookie;
  });

  it('clears access and refresh cookies on logout', async () => {
    const leftoverAccess = accessToken;
    const res = await req('/v1/auth/logout', { method: 'POST', json: {} });
    expect(res.status).toBe(200);
    const cleared = cookieHeaderFromResponse(res);
    // deleteCookie typically sets Max-Age=0 / empty value
    expect(cleared.toLowerCase()).toMatch(/gymos_access=/);
    expect(cleared.toLowerCase()).toMatch(/gymos_refresh=/);

    authCookies = '';
    accessToken = leftoverAccess;
    const blocked = await req('/v1/me');
    expect(blocked.status).toBe(401);

    // Re-login so the rest of the suite keeps a live session.
    const login = await req('/v1/auth/login', {
      method: 'POST',
      json: { email: 'coach@pilot.local', password: COACH_PASSWORD },
    });
    expect(login.status).toBe(200);
    accessToken = accessCookie(login);
    authCookies = cookieHeaderFromResponse(login);
  });

  it('clears the session cookies when a refresh arrives with an empty refresh token', async () => {
    const saved = authCookies;
    // The web route gate counts an empty cookie as a session, so the API must remove it.
    authCookies = 'gymos_refresh=; gymos_access=';
    const res = await req('/v1/auth/refresh', { method: 'POST', json: {} });
    authCookies = saved;
    expect(res.status).toBe(401);
    const cleared = cookieHeaderFromResponse(res).toLowerCase();
    expect(cleared).toMatch(/gymos_refresh=/);
    expect(cleared).toMatch(/gymos_access=/);
  });

  it('logout-all immediately rejects the access JWT', async () => {
    const leftoverAccess = accessToken;
    const res = await req('/v1/auth/logout-all', { method: 'POST', json: {} });
    expect(res.status).toBe(200);

    authCookies = '';
    accessToken = leftoverAccess;
    const blocked = await req('/v1/me');
    expect(blocked.status).toBe(401);

    const login = await req('/v1/auth/login', {
      method: 'POST',
      json: { email: 'coach@pilot.local', password: COACH_PASSWORD },
    });
    expect(login.status).toBe(200);
    accessToken = accessCookie(login);
    authCookies = cookieHeaderFromResponse(login);
  });

  it('exposes public config without auth', async () => {
    const res = await app.request('/v1/config/public');
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      appName: string;
      currencies: string[];
      locales: { enabled: string[] };
      defaultCountry: string;
      unitPrefs: { weight: string; height: string; length: string };
      nutrition?: {
        weeklyDeltaKg?: {
          LOSE?: { CONSERVATIVE?: number; STANDARD?: number; AGGRESSIVE?: number };
          GAIN?: { CONSERVATIVE?: number; STANDARD?: number; AGGRESSIVE?: number };
        };
      };
    };
    expect(body.appName).toBe('GymOS Coach');
    expect(body.currencies).toContain('PKR');
    expect(body.locales.enabled).toEqual(expect.arrayContaining(['en', 'ur']));
    expect(body.defaultCountry).toBe('PK');
    expect(body.unitPrefs).toEqual({ weight: 'kg', height: 'ft_in', length: 'in' });
    expect(body.nutrition?.weeklyDeltaKg).toBeUndefined();
  });
});

describe('roster & clients', () => {
  it('lists the seeded demo client attention-first', async () => {
    const res = await req('/v1/clients');
    expect(res.status).toBe(200);
    const body = (await res.json()) as { items: { name: string; attentionScore: number }[] };
    expect(body.items.some((i) => i.name === 'Adnan (Demo)')).toBe(true);
  });

  it('creates a new client and auto-assigns the pilot coach', async () => {
    const res = await req('/v1/clients', {
      method: 'POST',
      json: {
        name: 'Sara Test',
        sex: 'F',
        dob: '1996-05-01',
        heightCm: 165,
        activityLevel: 1.375,
      },
    });
    expect(res.status).toBe(200);
    const client = (await res.json()) as { id: string; name: string };
    expect(client.name).toBe('Sara Test');

    const detail = await req(`/v1/clients/${client.id}`);
    expect(detail.status).toBe(200);
  });

  it('validates request bodies (422 problem+json)', async () => {
    const res = await req('/v1/clients', { method: 'POST', json: { name: '', sex: 'X' } });
    expect(res.status).toBe(422);
    expect(res.headers.get('content-type')).toContain('application/problem+json');
  });
});

describe('PATCH bodies that change nothing', () => {
  const someId = '00000000-0000-4000-8000-000000000000';
  const routes: [string, () => string][] = [
    ['/v1/clients/{clientId}', () => `/v1/clients/${demoClientId}`],
    ['/v1/me', () => '/v1/me'],
    ['/v1/goals/{id}', () => `/v1/goals/${someId}`],
    ['/v1/meal-plans/{id}', () => `/v1/meal-plans/${someId}`],
    ['/v1/check-ins/{id}', () => `/v1/check-ins/${someId}`],
  ];

  it.each(
    routes.flatMap(([route, url]) => [
      [route, 'only a field it does not know', url, { nickname: 'Sam' }] as const,
      [route, 'no field', url, {}] as const,
    ]),
  )('%s refuses %s', async (_route, _name, url, json) => {
    const res = await req(url(), { method: 'PATCH', json });
    expect(res.status, await res.clone().text()).toBe(422);
    expect(await res.json()).toMatchObject({ code: 'VALIDATION_FAILED' });
  });

  it('still updates a client when a known field comes with one it does not know', async () => {
    const res = await req(`/v1/clients/${demoClientId}`, {
      method: 'PATCH',
      json: { status: 'active', nickname: 'Sam' },
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ id: demoClientId, status: 'active' });
  });
});

describe('the pilot core loop', () => {
  it('records vitals', async () => {
    const res = await req(`/v1/clients/${demoClientId}/vitals`, {
      method: 'POST',
      json: {
        weightKg: 84.1,
        waistCm: 95.5,
        armLeftCm: 31,
        armRightCm: 32,
        thighLeftCm: 52,
        thighRightCm: 53,
      },
    });
    expect(res.status).toBe(200);
    const recorded = (await res.json()) as {
      armLeftCm: number | null;
      armRightCm: number | null;
      thighLeftCm: number | null;
      thighRightCm: number | null;
    };
    expect(recorded.armLeftCm).toBe(31);
    expect(recorded.armRightCm).toBe(32);
    expect(recorded.thighLeftCm).toBe(52);
    expect(recorded.thighRightCm).toBe(53);
  });

  it('generates two options per meal honoring the peanut allergy + halal profile', async () => {
    const res = await req(`/v1/clients/${demoClientId}/meal-plans/generate`, {
      method: 'POST',
      json: {},
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      plan: { id: string; status: string; targets: { kcal: number } };
      items: {
        foodId: string;
        mealName: string;
        mealIndex: number;
        portionGrams: number;
        macros: { kcal: number };
        day: number;
      }[];
    };
    expect(body.plan.status).toBe('DRAFT');
    // Option n of a meal is stored in `day`: two options, each a whole day's meals.
    expect(new Set(body.items.map((i) => i.day))).toEqual(new Set([1, 2]));
    expect(new Set(body.items.map((i) => i.mealIndex)).size).toBe(4);
    expect(body.items.every((i) => i.mealName.length > 0)).toBe(true);

    // Independent verification: no peanut-tagged and no non-halal foods present.
    const foodIds = [...new Set(body.items.map((i) => i.foodId))];
    const foods = await Promise.all(
      foodIds.map(async (id) => {
        const rows = await db.select().from(schema.foods);
        return rows.find((f) => f.id === id);
      }),
    );
    for (const food of foods) {
      expect(food?.allergenTags).not.toContain('peanut');
      expect(food?.dietaryFlags.halalStatus).toBe('HALAL');
    }

    // Day totals within tolerance of targets.
    const dayKcal = new Map<number, number>();
    for (const item of body.items) {
      dayKcal.set(item.day, (dayKcal.get(item.day) ?? 0) + item.macros.kcal);
    }
    for (const [, kcal] of dayKcal) {
      expect(Math.abs(kcal - body.plan.targets.kcal) / body.plan.targets.kcal).toBeLessThanOrEqual(
        0.06, // 5% solver tolerance + rounding slack
      );
    }
  });

  it('edits portions with server-side macro recomputation, then publishes', async () => {
    const plans = await req(`/v1/clients/${demoClientId}/meal-plans`);
    const list = (await plans.json()) as { items: { id: string; status: string }[] };
    const draft = list.items.find((p) => p.status === 'DRAFT');
    expect(draft).toBeDefined();
    if (!draft) return;

    const detail = await req(`/v1/meal-plans/${draft.id}`);
    const withItems = (await detail.json()) as {
      items: { id: string; portionGrams: number; macros: { kcal: number } }[];
    };
    const first = withItems.items[0];
    expect(first).toBeDefined();
    if (!first) return;

    const patched = await req(`/v1/meal-plans/${draft.id}`, {
      method: 'PATCH',
      json: {
        ops: [{ op: 'set-portion', itemId: first.id, portionGrams: first.portionGrams * 2 }],
      },
    });
    expect(patched.status).toBe(200);
    const after = (await patched.json()) as {
      items: { id: string; macros: { kcal: number } }[];
    };
    const editedItem = after.items.find((i) => i.id === first.id);
    expect(editedItem?.macros.kcal).toBeGreaterThan(first.macros.kcal * 1.8);

    const published = await req(`/v1/meal-plans/${draft.id}/publish`, {
      method: 'POST',
      json: { reviewed: true, acknowledgeDrift: true },
    });
    expect(published.status).toBe(200);
    const plan = (await published.json()) as { status: string };
    expect(plan.status).toBe('PUBLISHED');
  });

  it('regenerates a new draft without superseding the live published plan', async () => {
    const before = await req(`/v1/clients/${demoClientId}/meal-plans`);
    const beforeList = (await before.json()) as {
      items: { id: string; version: number; status: string }[];
    };
    const published = beforeList.items.find((p) => p.status === 'PUBLISHED');
    expect(published).toBeDefined();
    if (!published) return;

    const regen = await req(`/v1/clients/${demoClientId}/meal-plans/generate`, {
      method: 'POST',
      json: { mealCount: 3 },
    });
    expect(regen.status).toBe(200);
    const body = (await regen.json()) as {
      plan: { id: string; version: number; status: string };
    };
    expect(body.plan.status).toBe('DRAFT');
    expect(body.plan.version).toBeGreaterThan(published.version);

    const after = await req(`/v1/clients/${demoClientId}/meal-plans`);
    const afterList = (await after.json()) as {
      items: { id: string; version: number; status: string }[];
    };
    expect(afterList.items.find((p) => p.id === published.id)?.status).toBe('PUBLISHED');
    expect(afterList.items.find((p) => p.id === body.plan.id)?.status).toBe('DRAFT');

    const pdf = await req(`/v1/meal-plans/${body.plan.id}/diet-plan.pdf`);
    expect(pdf.status).toBe(200);
    expect(pdf.headers.get('content-type')).toContain('application/pdf');
    expect(pdf.headers.get('content-disposition') ?? '').toContain('Diet-Plan');
    const bytes = await pdf.arrayBuffer();
    expect(bytes.byteLength).toBeGreaterThan(400);
    const magic = String.fromCharCode(...new Uint8Array(bytes).slice(0, 4));
    expect(magic).toBe('%PDF');

    const republish = await req(`/v1/meal-plans/${body.plan.id}/publish`, {
      method: 'POST',
      json: { reviewed: true, acknowledgeDrift: true },
    });
    expect(republish.status).toBe(200);
    const final = await req(`/v1/clients/${demoClientId}/meal-plans`);
    const finalList = (await final.json()) as { items: { id: string; status: string }[] };
    expect(finalList.items.find((p) => p.id === body.plan.id)?.status).toBe('PUBLISHED');
    expect(finalList.items.find((p) => p.id === published.id)?.status).toBe('SUPERSEDED');
  });

  it('re-validates the published plan when dietary restrictions change (safety loop)', async () => {
    // The plan certainly contains a milk-tagged food? Not guaranteed — use wheat_gluten:
    // roti/staple is near-certain in a Pakistani plan; assert flagging only if present.
    const res = await req(`/v1/clients/${demoClientId}/dietary-profile`, {
      method: 'PUT',
      json: {
        restrictions: [
          { type: 'ALLERGY_SEVERE', code: 'allergen:peanut' },
          { type: 'RELIGIOUS', code: 'religious:halal' },
          { type: 'ALLERGY_SEVERE', code: 'allergen:wheat_gluten' },
        ],
      },
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { profile: { version: number }; planFlagged: boolean };
    expect(body.profile.version).toBe(2);

    const plans = await req(`/v1/clients/${demoClientId}/meal-plans`);
    const list = (await plans.json()) as { items: { status: string }[] };
    if (body.planFlagged) {
      expect(list.items.some((p) => p.status === 'NEEDS_REVIEW')).toBe(true);
      const unread = await req('/v1/notifications/unread-count');
      const count = (await unread.json()) as { count: number };
      expect(count.count).toBeGreaterThan(0);
    } else {
      expect(list.items.some((p) => p.status === 'PUBLISHED')).toBe(true);
    }
  });

  it('completes the due weekly check-in and returns an engine verdict', async () => {
    const due = await req('/v1/check-ins');
    const dueList = (await due.json()) as { items: { clientId: string }[] };
    expect(dueList.items.some((i) => i.clientId === demoClientId)).toBe(true);

    const res = await req(`/v1/clients/${demoClientId}/check-ins`, {
      method: 'POST',
      json: { vitals: { weightKg: 84.0 }, adherenceRating: 4 },
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { verdict: { type: string; confidence: number } };
    // The seed provides 8 weeks of weigh-ins: INSUFFICIENT_DATA here would mean
    // the timestamp parsing regressed (Postgres SQL-format vs strict ISO).
    expect(['HOLD', 'ADJUST_TARGETS', 'ADHERENCE_FOCUS', 'PLATEAU_PROTOCOL']).toContain(
      body.verdict.type,
    );
    expect(body.verdict.confidence).toBeGreaterThanOrEqual(0);
    expect(body.verdict.confidence).toBeLessThanOrEqual(1);

    // A fresh DUE check-in was scheduled for next week.
    const dueAfter = await req('/v1/check-ins');
    const dueAfterList = (await dueAfter.json()) as { items: { clientId: string }[] };
    expect(dueAfterList.items.some((i) => i.clientId === demoClientId)).toBe(true);

    const listRes = await req(`/v1/clients/${demoClientId}/check-ins`);
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as {
      items: {
        id: string;
        status: string;
        vitalsId: string | null;
        weightKg: number | null;
      }[];
    };
    const linked = listBody.items.find(
      (row) => row.status === 'COMPLETED' && row.vitalsId !== null,
    );
    const dueRow = listBody.items.find((row) => row.status === 'DUE');
    expect(linked?.weightKg).toBe(84);
    expect(dueRow?.weightKg).toBeNull();
  });

  it('blocks generation for a pregnant client until an override is supplied', async () => {
    const create = await req('/v1/clients', {
      method: 'POST',
      json: {
        name: 'Gated Client',
        sex: 'F',
        dob: '1992-01-01',
        heightCm: 160,
        activityLevel: 1.375,
        medicalFlags: { pregnant: true },
      },
    });
    const client = (await create.json()) as { id: string };

    await req(`/v1/clients/${client.id}/vitals`, { method: 'POST', json: { weightKg: 65 } });
    await req(`/v1/clients/${client.id}/goals`, {
      method: 'POST',
      json: { preset: 'MAINTAIN', rate: 'STANDARD', startWeightKg: 65 },
    });

    const blocked = await req(`/v1/clients/${client.id}/meal-plans/generate`, {
      method: 'POST',
      json: {},
    });
    expect(blocked.status).toBe(403);
    const problem = (await blocked.json()) as { code: string };
    expect(problem.code).toBe('BLOCKED_REQUIRES_OVERRIDE');

    const overridden = await req(`/v1/clients/${client.id}/meal-plans/generate`, {
      method: 'POST',
      json: { override: { reason: 'Cleared by physician letter dated last week' } },
    });
    expect(overridden.status).toBe(200);
  });

  it('replays idempotent POSTs instead of double-writing', async () => {
    const key = 'test-idempotency-key-1'; // gitleaks:allow — non-secret test fixture
    const first = await req(`/v1/clients/${demoClientId}/vitals`, {
      method: 'POST',
      headers: { 'idempotency-key': key },
      json: { weightKg: 83.9 },
    });
    expect(first.status).toBe(200);
    const firstBody = (await first.json()) as { id: string };

    const replay = await req(`/v1/clients/${demoClientId}/vitals`, {
      method: 'POST',
      headers: { 'idempotency-key': key },
      json: { weightKg: 83.9 },
    });
    expect(replay.headers.get('x-idempotent-replay')).toBe('true');
    const replayBody = (await replay.json()) as { id: string };
    expect(replayBody.id).toBe(firstBody.id);

    const conflict = await req(`/v1/clients/${demoClientId}/vitals`, {
      method: 'POST',
      headers: { 'idempotency-key': key },
      json: { weightKg: 99 },
    });
    expect(conflict.status).toBe(422);
    expect(await conflict.json()).toMatchObject({ code: 'IDEMPOTENCY_CONFLICT' });
  });

  it('does not keep a refusal for too many plans, so the same save works once there is room', async () => {
    const [tenant] = await db.select().from(schema.tenantConfigs);
    if (!tenant) throw new Error('no tenant config');
    const setQuota = (monthlyGenerationQuota: number) =>
      upsertTenantConfig(db, {
        orgId: tenant.orgId,
        slug: tenant.slug,
        manifest: { ...manifest, aiConfig: { ...manifest.aiConfig, monthlyGenerationQuota } },
      });
    const generate = () =>
      req(`/v1/clients/${demoClientId}/meal-plans/generate`, {
        method: 'POST',
        headers: { 'idempotency-key': 'test-idempotency-key-quota' }, // gitleaks:allow — non-secret test fixture
        json: {},
      });
    await setQuota(1);
    expect((await generate()).status).toBe(429);
    await setQuota(manifest.aiConfig.monthlyGenerationQuota);
    const made = await generate();
    expect(made.status).toBe(200);
    expect(made.headers.get('x-idempotent-replay')).toBeNull();
    expect((await generate()).headers.get('x-idempotent-replay')).toBe('true');
  });

  it('ADR-0015 D3: regenerates one meal without touching any other meal, day, or plan', async () => {
    const create = await req('/v1/clients', {
      method: 'POST',
      json: {
        name: 'Regenerate Meal Client',
        sex: 'M',
        dob: '1990-01-01',
        heightCm: 178,
        activityLevel: 1.55,
      },
    });
    const client = (await create.json()) as { id: string };
    await req(`/v1/clients/${client.id}/vitals`, { method: 'POST', json: { weightKg: 80 } });
    await req(`/v1/clients/${client.id}/goals`, {
      method: 'POST',
      json: { preset: 'MAINTAIN', rate: 'STANDARD', startWeightKg: 80 },
    });

    const generated = await req(`/v1/clients/${client.id}/meal-plans/generate`, {
      method: 'POST',
      json: { mealCount: 3 },
    });
    expect(generated.status).toBe(200);
    const generatedBody = (await generated.json()) as { plan: { id: string } };
    const planId = generatedBody.plan.id;

    // Fetch "before" via the same getPlanWithItems-backed shape the regenerate
    // response uses, so the comparison below isn't skewed by response-shape
    // differences between the generate and regenerate endpoints.
    const beforeDetail = await req(`/v1/meal-plans/${planId}`);
    const before = (await beforeDetail.json()) as {
      items: { id: string; day: number; mealIndex: number; mealName: string }[];
    };
    const untouchedBefore = before.items.filter((i) => !(i.day === 2 && i.mealIndex === 0));

    const res = await req(`/v1/meal-plans/${planId}/days/2/meals/0/regenerate`, {
      method: 'POST',
      json: {},
    });
    expect(res.status, await res.clone().text()).toBe(200);
    const after = (await res.json()) as {
      items: { id: string; day: number; mealIndex: number; mealName: string }[];
    };
    const untouchedAfter = after.items.filter((i) => !(i.day === 2 && i.mealIndex === 0));

    // Every other day/meal is byte-identical — a coach's other edits are never touched.
    expect(untouchedAfter).toEqual(untouchedBefore);

    const regenerated = after.items.filter((i) => i.day === 2 && i.mealIndex === 0);
    expect(regenerated.length).toBeGreaterThan(0);

    const events = await db
      .select()
      .from(schema.aiFeedbackEvents)
      .where(eq(schema.aiFeedbackEvents.planId, planId));
    expect(events.some((e) => e.kind === 'REGENERATE_MEAL')).toBe(true);
  });

  describe('O16: manual add and swap refuse a food with the client allergen', () => {
    let planId = '';
    let firstItemId = '';
    let peanutId = '';
    let milkId = '';
    let cleanId = '';

    type Detail = { items: { id: string; foodId: string; portionGrams: number }[] };
    const planItems = async () =>
      ((await (await req(`/v1/meal-plans/${planId}`)).json()) as Detail).items;
    const patch = (ops: unknown[]) =>
      req(`/v1/meal-plans/${planId}`, { method: 'PATCH', json: { ops } });
    const addOp = (foodId: string) => ({
      op: 'add',
      day: 1,
      mealIndex: 0,
      mealSlot: 'breakfast',
      foodId,
      portionGrams: 50,
    });

    beforeAll(async () => {
      const create = await req('/v1/clients', {
        method: 'POST',
        json: {
          name: 'Allergen Client',
          sex: 'M',
          dob: '1990-01-01',
          heightCm: 175,
          activityLevel: 1.55,
        },
      });
      const client = (await create.json()) as { id: string };
      await req(`/v1/clients/${client.id}/vitals`, { method: 'POST', json: { weightKg: 75 } });
      await req(`/v1/clients/${client.id}/goals`, {
        method: 'POST',
        json: { preset: 'MAINTAIN', rate: 'STANDARD', startWeightKg: 75 },
      });
      const profile = await req(`/v1/clients/${client.id}/dietary-profile`, {
        method: 'PUT',
        json: {
          restrictions: [
            { type: 'ALLERGY_SEVERE', code: 'allergen:peanut' },
            { type: 'ALLERGY_MILD', code: 'allergen:milk' },
          ],
        },
      });
      expect(profile.status).toBe(200);
      const generated = await req(`/v1/clients/${client.id}/meal-plans/generate`, {
        method: 'POST',
        json: { mealCount: 3 },
      });
      expect(generated.status, await generated.clone().text()).toBe(200);
      planId = ((await generated.json()) as { plan: { id: string } }).plan.id;
      firstItemId = (await planItems())[0]?.id ?? '';

      const foods = await db.select().from(schema.foods);
      peanutId = foods.find((f) => f.name === 'Peanut butter')?.id ?? '';
      milkId = foods.find((f) => f.allergenTags.includes('milk'))?.id ?? '';
      cleanId = foods.find((f) => f.allergenTags.length === 0)?.id ?? '';
      expect([firstItemId, peanutId, milkId, cleanId]).not.toContain('');
    });

    it('refuses a manual add of a severe-allergen food and rolls back the whole batch', async () => {
      const before = await planItems();
      const first = before[0];
      expect(first).toBeDefined();
      if (!first) return;
      const res = await patch([
        { op: 'set-portion', itemId: first.id, portionGrams: first.portionGrams * 2 },
        addOp(peanutId),
      ]);
      expect(res.status).toBe(422);
      expect(res.headers.get('content-type')).toContain('application/problem+json');
      expect(await res.json()).toMatchObject({
        code: 'ALLERGEN_CONFLICT',
        detail: `allergen=peanut, foodId=${peanutId}`,
      });
      expect(await planItems()).toEqual(before);
    });

    it('refuses a swap to a severe-allergen food', async () => {
      const before = await planItems();
      const res = await patch([{ op: 'swap', itemId: firstItemId, foodId: peanutId }]);
      expect(res.status).toBe(422);
      expect(((await res.json()) as { code: string }).code).toBe('ALLERGEN_CONFLICT');
      expect(await planItems()).toEqual(before);
    });

    it('refuses a mild allergy too, as the solver filter does', async () => {
      const res = await patch([addOp(milkId)]);
      expect(res.status).toBe(422);
      expect(((await res.json()) as { code: string }).code).toBe('ALLERGEN_CONFLICT');
    });

    it('still adds a food without the allergen', async () => {
      const before = await planItems();
      const res = await patch([addOp(cleanId)]);
      expect(res.status).toBe(200);
      const after = ((await res.json()) as Detail).items;
      expect(after).toHaveLength(before.length + 1);
      expect(after.some((i) => i.foodId === cleanId)).toBe(true);
    });

    it('refuses a swap on a NEEDS_REVIEW plan, the usual state after an allergy is added', async () => {
      // A profile change flags a published plan NEEDS_REVIEW; set it directly to keep the test short.
      await db
        .update(schema.mealPlans)
        .set({ status: 'NEEDS_REVIEW' })
        .where(eq(schema.mealPlans.id, planId));
      const before = await planItems();
      const res = await patch([{ op: 'swap', itemId: firstItemId, foodId: peanutId }]);
      expect(res.status).toBe(422);
      expect(((await res.json()) as { code: string }).code).toBe('ALLERGEN_CONFLICT');
      expect(await planItems()).toEqual(before);
    });

    it('refuses to copy an allergen item already in the plan to the other days', async () => {
      // An item from before this check (or a hand edit to the database): insert it directly.
      await db.insert(schema.mealPlanItems).values({
        planId,
        day: 1,
        mealIndex: 0,
        mealSlot: 'breakfast',
        mealName: 'breakfast, day 1',
        foodId: peanutId,
        portionGrams: 30,
        macros: { kcal: 176, proteinG: 7.5, fatG: 15, carbsG: 6 },
        macrosSource: 'food_db',
        position: 99,
      });
      const before = await planItems();
      const res = await patch([{ op: 'apply-day-to-week', day: 1 }]);
      expect(res.status).toBe(422);
      expect(await res.json()).toMatchObject({
        code: 'ALLERGEN_CONFLICT',
        detail: `allergen=peanut, foodId=${peanutId}`,
      });
      expect(await planItems()).toEqual(before);
    });
  });

  it('B2: refuses to publish a draft with no items', async () => {
    const create = await req('/v1/clients', {
      method: 'POST',
      json: {
        name: 'Empty Draft Client',
        sex: 'F',
        dob: '1992-01-01',
        heightCm: 165,
        activityLevel: 1.375,
      },
    });
    const client = (await create.json()) as { id: string };
    await req(`/v1/clients/${client.id}/vitals`, { method: 'POST', json: { weightKg: 65 } });
    await req(`/v1/clients/${client.id}/goals`, {
      method: 'POST',
      json: { preset: 'MAINTAIN', rate: 'STANDARD', startWeightKg: 65 },
    });
    const generated = await req(`/v1/clients/${client.id}/meal-plans/generate`, {
      method: 'POST',
      json: { mealCount: 3 },
    });
    expect(generated.status).toBe(200);
    const { plan } = (await generated.json()) as { plan: { id: string } };
    // A coach reaches this state by removing every item; delete them directly to keep the test short.
    await db.delete(schema.mealPlanItems).where(eq(schema.mealPlanItems.planId, plan.id));

    const res = await req(`/v1/meal-plans/${plan.id}/publish`, {
      method: 'POST',
      json: { reviewed: true, acknowledgeDrift: true },
    });
    expect(res.status).toBe(422);
    expect(res.headers.get('content-type')).toContain('application/problem+json');
    expect(await res.json()).toMatchObject({
      code: 'PLAN_EMPTY',
      title: 'Plan has no meals. Add food before publishing',
    });

    const after = await req(`/v1/meal-plans/${plan.id}`);
    expect(((await after.json()) as { plan: { status: string } }).plan.status).toBe('DRAFT');
  });

  it('ADR-0015 D2: keeps formatting, versions only real changes and refuses with 422', async () => {
    type Saved = {
      instructions: { version: number; richText: string; plainText: string; changed: boolean };
    };
    const put = (text: string) =>
      req('/v1/me/meal-instructions', { method: 'PUT', json: { text } });
    const save = async (text: string) => {
      const res = await put(text);
      expect(res.status).toBe(200);
      return ((await res.json()) as Saved).instructions;
    };

    const first = await save('<h3>Tone</h3><p>Warm words</p>');
    expect(first).toMatchObject({
      richText: '<h3>Tone</h3><p>Warm words</p>',
      plainText: 'Tone\nWarm words',
      changed: true,
    });
    expect(await save('<h3>Tone</h3><p>Warm words</p>')).toMatchObject({
      version: first.version,
      changed: false,
    });
    expect(await save('<h3>Tone</h3><p><b>Warm</b> words</p>')).toMatchObject({
      version: first.version + 1,
      changed: false,
    });

    for (const [text, code] of [
      [`<p>${'a'.repeat(2001)}</p>`, 'INSTRUCTIONS_TOO_LONG'],
      ['<p>le&#8203;an</p>', 'INSTRUCTIONS_REFUSED'],
      ['<p>Call 0300 1234567</p>', 'INSTRUCTIONS_CONTACT_DETAILS'],
    ] as const) {
      const refused = await put(text);
      expect(refused.status).toBe(422);
      expect(await refused.json()).toMatchObject({ code });
    }

    const fetched = await req('/v1/me/meal-instructions');
    expect(((await fetched.json()) as Saved).instructions).toMatchObject({
      version: first.version + 1,
      richText: '<h3>Tone</h3><p><b>Warm</b> words</p>',
    });

    expect(await save('')).toMatchObject({ richText: '', plainText: '', changed: true });
  });

  it('ADR-0015 D2: saves sanitized coach instructions and threads them into the next generation', async () => {
    const dirty = 'Prefer <img src=x onerror="steal()"> high-protein breakfasts.\u200B';
    const saved = await req('/v1/me/meal-instructions', { method: 'PUT', json: { text: dirty } });
    expect(saved.status).toBe(200);
    const savedBody = (await saved.json()) as {
      instructions: {
        richText: string;
        plainText: string;
        previousPlainText: string | null;
        changed: boolean;
      };
    };
    expect(savedBody.instructions.richText).toBe('<p>Prefer high-protein breakfasts.</p>');
    expect(savedBody.instructions.plainText).toContain('high-protein breakfasts');
    expect(savedBody.instructions.changed).toBe(true);

    const fetched = await req('/v1/me/meal-instructions');
    expect(fetched.status).toBe(200);
    const fetchedBody = (await fetched.json()) as {
      instructions: { plainText: string } | null;
    };
    expect(fetchedBody.instructions?.plainText).toBe(savedBody.instructions.plainText);

    // Saving again with unchanged (post-sanitization) text reports changed: false.
    const resaved = await req('/v1/me/meal-instructions', { method: 'PUT', json: { text: dirty } });
    const resavedBody = (await resaved.json()) as { instructions: { changed: boolean } };
    expect(resavedBody.instructions.changed).toBe(false);

    // Threaded into the next generation, even in AI_MODE=fallback (the coach
    // layer's presence is recorded before narrate() is ever called).
    const generated = await req(`/v1/clients/${demoClientId}/meal-plans/generate`, {
      method: 'POST',
      json: {},
    });
    expect(generated.status).toBe(200);
    const generatedBody = (await generated.json()) as { generationId: string };
    const [generationRow] = await db
      .select({ validation: schema.planGenerations.validation })
      .from(schema.planGenerations)
      .where(eq(schema.planGenerations.id, generatedBody.generationId));
    const validation = generationRow?.validation as { promptLayers?: { coach?: boolean } } | null;
    expect(validation?.promptLayers?.coach).toBe(true);
  });

  it('onboards a client atomically and serves a credentials PDF', async () => {
    const signedAt = new Date().toISOString();
    const signaturePngBase64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

    const onboard = await req('/v1/clients/onboard', {
      method: 'POST',
      json: {
        client: {
          name: 'Onboard Suite',
          sex: 'M',
          phone: '+923001112233',
          email: 'onboard@example.com',
          heightCm: 178,
          activityLevel: 1.55,
          medicalFlags: {
            conditions: ['asthma'],
            physicianClearanceRequired: true,
          },
          intake: {
            signaturePngBase64,
            signedAt,
            heightDisplayUnit: 'cm',
          },
        },
        vitals: {
          weightKg: 82,
          waistCm: 90,
          armLeftCm: 32.5,
          armRightCm: 33,
          thighLeftCm: 54,
          thighRightCm: 55.5,
        },
        goal: { preset: 'LOSE', rate: 'CONSERVATIVE', startWeightKg: 82, targetWeightKg: 75 },
        dietary: [{ type: 'ALLERGY_SEVERE', code: 'allergen:peanut' }],
      },
    });
    expect(onboard.status).toBe(200);
    const body = (await onboard.json()) as {
      client: { id: string; email: string | null; intake: { signedAt?: string } | null };
      vitals: {
        weightKg: number | null;
        waistCm: number | null;
        armLeftCm: number | null;
        armRightCm: number | null;
        thighLeftCm: number | null;
        thighRightCm: number | null;
      };
      goal: { preset: string; expectedWeeklyDeltaKg: number };
    };
    expect(body.client.email).toBe('onboard@example.com');
    expect(body.client.intake?.signedAt).toBe(signedAt);
    expect(body.vitals.weightKg).toBe(82);
    expect(body.vitals.waistCm).toBe(90);
    expect(body.vitals.armLeftCm).toBe(32.5);
    expect(body.vitals.armRightCm).toBe(33);
    expect(body.vitals.thighLeftCm).toBe(54);
    expect(body.vitals.thighRightCm).toBe(55.5);
    expect(body.goal.preset).toBe('LOSE');
    expect(body.goal.expectedWeeklyDeltaKg).toBe(-0.25);

    const dietary = await req(`/v1/clients/${body.client.id}/dietary-profile`);
    expect(dietary.status).toBe(200);
    const dietBody = (await dietary.json()) as {
      profile: { restrictions: { code: string }[] } | null;
    };
    expect(dietBody.profile?.restrictions.map((r) => r.code)).toContain('allergen:peanut');

    const pdf = await req(`/v1/clients/${body.client.id}/credentials.pdf`);
    expect(pdf.status).toBe(200);
    expect(pdf.headers.get('content-type')).toContain('application/pdf');
    const bytes = await pdf.arrayBuffer();
    expect(bytes.byteLength).toBeGreaterThan(500);
    const magic = String.fromCharCode(...new Uint8Array(bytes).slice(0, 4));
    expect(magic).toBe('%PDF');

    const unsignedPdf = await req(`/v1/clients/${demoClientId}/credentials.pdf`);
    expect(unsignedPdf.status).toBe(422);
  });

  it('creates a goal without DOB using the age-30 fallback', async () => {
    const create = await req('/v1/clients', {
      method: 'POST',
      json: {
        name: 'No DOB Client',
        sex: 'M',
        heightCm: 175,
        activityLevel: 1.55,
      },
    });
    expect(create.status).toBe(200);
    const client = (await create.json()) as { id: string };
    const goal = await req(`/v1/clients/${client.id}/goals`, {
      method: 'POST',
      json: { preset: 'MAINTAIN', rate: 'STANDARD', startWeightKg: 80 },
    });
    expect(goal.status).toBe(200);
  });

  it('saves activity and the active goal atomically without replacing check-ins', async () => {
    const create = await req('/v1/clients', {
      method: 'POST',
      json: {
        name: 'Goal Edit Client',
        sex: 'F',
        dob: '1971-01-01',
        heightCm: 150,
        activityLevel: 1.2,
      },
    });
    expect(create.status).toBe(200);
    const client = (await create.json()) as { id: string };

    const initial = await req(`/v1/clients/${client.id}/goal`, {
      method: 'PUT',
      json: {
        activityLevel: 1.2,
        preset: 'MAINTAIN',
        rate: 'STANDARD',
        startWeightKg: 50,
        targetWeightKg: 50,
      },
    });
    expect(initial.status).toBe(200);
    const initialGoal = (await initial.json()) as {
      id: string;
      preset: string;
      tdeeEstimate: number;
    };

    const checkInsBefore = await req(`/v1/clients/${client.id}/check-ins`);
    expect(checkInsBefore.status).toBe(200);
    const beforeItems = (await checkInsBefore.json()) as {
      items: { id: string; status: string }[];
    };
    expect(beforeItems.items).toHaveLength(1);

    const edit = await req(`/v1/clients/${client.id}/goal`, {
      method: 'PUT',
      json: {
        activityLevel: 1.375,
        preset: 'GAIN',
        rate: 'STANDARD',
        startWeightKg: 50,
        targetWeightKg: 55,
      },
    });
    expect(edit.status).toBe(200);
    const editedGoal = (await edit.json()) as {
      id: string;
      preset: string;
      tdeeEstimate: number;
    };
    expect(editedGoal.id).toBe(initialGoal.id);
    expect(editedGoal.preset).toBe('GAIN');
    expect(editedGoal.tdeeEstimate).not.toBe(initialGoal.tdeeEstimate);

    const checkInsAfter = await req(`/v1/clients/${client.id}/check-ins`);
    const afterItems = (await checkInsAfter.json()) as {
      items: { id: string; status: string }[];
    };
    expect(afterItems.items).toEqual(beforeItems.items);

    const refused = await req(`/v1/clients/${client.id}/goal`, {
      method: 'PUT',
      json: {
        activityLevel: 1.2,
        preset: 'RECOMP',
        rate: 'AGGRESSIVE',
        startWeightKg: 200,
        targetWeightKg: 180,
      },
    });
    expect(refused.status).toBe(422);

    const detail = await req(`/v1/clients/${client.id}`);
    const detailBody = (await detail.json()) as {
      client: { activityLevel: number };
      goal: { id: string; preset: string; expectedWeeklyDeltaKg: number };
    };
    expect(detailBody.client.activityLevel).toBe(1.375);
    expect(detailBody.goal).toMatchObject({ id: initialGoal.id, preset: 'GAIN' });

    const clamped = await req(`/v1/clients/${client.id}/goal`, {
      method: 'PUT',
      json: {
        activityLevel: 1.2,
        preset: 'LOSE',
        rate: 'AGGRESSIVE',
        startWeightKg: 45,
        targetWeightKg: 40,
      },
    });
    expect(clamped.status).toBe(200);
    const clampedGoal = (await clamped.json()) as {
      preset: string;
      expectedWeeklyDeltaKg: number;
      initialTargets: { kcal: number };
    };
    expect(clampedGoal.preset).toBe('LOSE');
    expect(clampedGoal.initialTargets.kcal).toBe(1200);
    expect(clampedGoal.expectedWeeklyDeltaKg).toBeGreaterThan(-0.5);

    const auditRows = await db.select().from(schema.auditLog);
    const goalAudit = auditRows.find(
      (row) => row.action === 'goal.update' && row.resourceId === initialGoal.id,
    );
    expect(goalAudit?.before).toMatchObject({ activityLevel: 1.2, preset: 'MAINTAIN' });
    expect(goalAudit?.after).toMatchObject({ activityLevel: 1.375, preset: 'GAIN' });
  });
});

describe('openapi document', () => {
  it('serves the generated spec', async () => {
    const res = await req('/openapi.json');
    expect(res.status).toBe(200);
    const doc = (await res.json()) as { openapi: string; paths: Record<string, unknown> };
    expect(doc.openapi).toBe('3.1.0');
    expect(Object.keys(doc.paths).length).toBeGreaterThanOrEqual(20);
  });
});
