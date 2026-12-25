import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { eq, isNotNull, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { TOKEN_TRANSPORT_BODY, TOKEN_TRANSPORT_HEADER } from '@gymos/core';
import { schema, type Db } from '@gymos/db';
import { hashPassword, resolvePrincipal } from '@gymos/modules/identity';
import {
  resetManifestCache,
  resetRegistryCache,
  tenantManifestSchema,
  upsertTenantConfig,
} from '@gymos/modules/tenancy';
import { buildApp, type App } from '../src/app';

vi.mock('@gymos/modules/identity', { spy: true });

/**
 * F7.11 (ruling O161): `Me.orgName` is the signed-in coach's own organisation's name, read from the
 * organisation row for the principal's org. Two organisations, one coach each; neither ever reads the
 * other's name, whatever the request carries.
 */
const pilot = tenantManifestSchema.parse(
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '../../../infra/tenants/pilot.json'), 'utf8'),
  ),
);
// The API boots with this manifest and falls back to it for an organisation with none (Gym B here).
const bootstrap = tenantManifestSchema.parse({
  ...pilot,
  name: 'Demo Bootstrap Name',
  currency: 'AED',
});
// Gym A's own manifest carries a different name from its organisation row: the row wins.
const manifestA = tenantManifestSchema.parse({
  ...pilot,
  slug: 'demo-a',
  name: 'Demo Manifest A',
});

const PASSWORD = randomUUID();
const GYM = { a: 'Demo Gym A', b: 'Demo Gym B' } as const;
const EMAIL = { a: 'coach-1@demo-a.local', b: 'coach-2@demo-b.local' } as const;

type MeBody = { userId: string; orgName?: string };
type Tokens = { accessToken: string; refreshToken: string; me: MeBody };

let app: App;
let db: Db;
const orgId = { a: '', b: '' };

const addGym = async (key: 'a' | 'b', coachName: string) => {
  const [org] = await db.insert(schema.organizations).values({ name: GYM[key] }).returning();
  if (!org) throw new Error('org insert failed');
  const [outlet] = await db
    .insert(schema.outlets)
    .values({ orgId: org.id, name: `${GYM[key]} Branch`, timezone: 'Asia/Karachi' })
    .returning();
  if (!outlet) throw new Error('outlet insert failed');
  const [user] = await db
    .insert(schema.users)
    .values({
      email: EMAIL[key],
      name: coachName,
      locale: 'en',
      passwordHash: await hashPassword(PASSWORD),
    })
    .returning();
  if (!user) throw new Error('user insert failed');
  await db
    .insert(schema.memberships)
    .values({ userId: user.id, role: 'COACH', orgId: org.id, outletId: outlet.id });
  await db.insert(schema.coaches).values({ userId: user.id });
  orgId[key] = org.id;
};

const login = async (key: 'a' | 'b') => {
  const res = await app.request('/v1/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY },
    body: JSON.stringify({ email: EMAIL[key], password: PASSWORD }),
  });
  expect(res.status).toBe(200);
  return (await res.json()) as Tokens;
};

const getMe = async (token: string, query = '', headers: Record<string, string> = {}) => {
  const res = await app.request(`/v1/me${query}`, {
    headers: { authorization: `Bearer ${token}`, ...headers },
  });
  expect(res.status).toBe(200);
  return res.text();
};

beforeAll(async () => {
  resetManifestCache();
  resetRegistryCache();
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, {
    migrationsFolder: path.resolve(import.meta.dirname, '../../../packages/db/migrations'),
  });
  db = pglite as unknown as Db;
  await addGym('a', 'Demo coach 1');
  await addGym('b', 'Demo coach 2');
  await upsertTenantConfig(db, { orgId: orgId.a, slug: manifestA.slug, manifest: manifestA });
  app = buildApp({
    db,
    manifest: bootstrap,
    env: { JWT_ACCESS_SECRET: 'a-test-jwt-access-secret-that-is-long-enough', AI_MODE: 'fallback' },
  });
});

describe('Me.orgName (F7.11)', () => {
  it("gives each coach their own organisation's name on GET /v1/me, from the organisation row", async () => {
    for (const [mine, other] of [
      ['a', 'b'],
      ['b', 'a'],
    ] as const) {
      const { accessToken } = await login(mine);
      const text = await getMe(accessToken);
      expect((JSON.parse(text) as MeBody).orgName).toBe(GYM[mine]);
      expect(text).not.toContain(GYM[other]);
      // Not the tenant manifest's name, and not the bootstrap fallback's.
      expect(text).not.toContain('Demo Manifest A');
      expect(text).not.toContain('Demo Bootstrap Name');
    }
  });

  it("never returns the other organisation's name, whatever id or slug the request sends", async () => {
    const { accessToken } = await login('b');
    const probes: [string, Record<string, string>][] = [
      [`?orgId=${orgId.a}`, {}],
      [`?org=${orgId.a}&organizationId=${orgId.a}&tenantId=${orgId.a}`, {}],
      ['?slug=demo-a&tenant=demo-a', {}],
      ['', { 'x-org-id': orgId.a, 'x-organization-id': orgId.a, 'x-tenant-id': orgId.a }],
      ['', { 'x-tenant': 'demo-a', 'x-tenant-slug': 'demo-a', 'x-slug': 'demo-a' }],
      [`?orgId=${orgId.a}&slug=demo-a`, { 'x-org-id': orgId.a, 'x-tenant-slug': 'demo-a' }],
    ];
    for (const [query, headers] of probes) {
      const text = await getMe(accessToken, query, headers);
      expect((JSON.parse(text) as MeBody).orgName).toBe(GYM.b);
      expect(text).not.toContain(GYM.a);
      expect(text).not.toContain('Demo Manifest A');
    }
  });

  it('keeps the name on PATCH /v1/me, and a body field cannot choose it', async () => {
    const { accessToken } = await login('b');
    const res = await app.request('/v1/me', {
      method: 'PATCH',
      headers: { authorization: `Bearer ${accessToken}`, 'content-type': 'application/json' },
      body: JSON.stringify({ defaultCountry: 'PK', orgId: orgId.a, orgName: GYM.a }),
    });
    const text = await res.text();
    // The body schema may refuse the unknown fields; if it answers 200, the name is still the coach's own.
    expect([200, 422]).toContain(res.status);
    expect(text).not.toContain(GYM.a);
    if (res.status === 200) expect((JSON.parse(text) as MeBody).orgName).toBe(GYM.b);
  });

  it("answers a valid PATCH /v1/me with 200 and the caller's own name", async () => {
    for (const mine of ['a', 'b'] as const) {
      const { accessToken } = await login(mine);
      const res = await app.request('/v1/me', {
        method: 'PATCH',
        headers: { authorization: `Bearer ${accessToken}`, 'content-type': 'application/json' },
        body: JSON.stringify({ defaultCountry: 'PK' }),
      });
      expect(res.status).toBe(200);
      const body = (await res.json()) as MeBody & { defaultCountry?: string };
      expect(body.orgName).toBe(GYM[mine]);
      expect(body.defaultCountry).toBe('PK');
    }
  });

  it('sends the same name in the login and refresh responses', async () => {
    for (const [mine, other] of [
      ['a', 'b'],
      ['b', 'a'],
    ] as const) {
      const signedIn = await login(mine);
      expect(signedIn.me.orgName).toBe(GYM[mine]);
      const res = await app.request(`/v1/auth/refresh?orgId=${orgId[other]}`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY,
          'x-org-id': orgId[other],
        },
        body: JSON.stringify({ refreshToken: signedIn.refreshToken, orgId: orgId[other] }),
      });
      expect(res.status).toBe(200);
      const text = await res.text();
      const refreshed = JSON.parse(text) as Tokens;
      expect(refreshed.me.orgName).toBe(GYM[mine]);
      expect(text).not.toContain(GYM[other]);
      // The three shapes are one shape.
      expect(JSON.parse(await getMe(refreshed.accessToken))).toEqual(refreshed.me);
      expect(refreshed.me).toEqual(signedIn.me);
    }
  });

  it('still refuses a signed-out GET /v1/me', async () => {
    const res = await app.request(`/v1/me?orgId=${orgId.a}`);
    expect(res.status).toBe(401);
    const text = await res.text();
    expect(text).not.toContain(GYM.a);
    expect(text).not.toContain(GYM.b);
  });

  it('leaves /v1/config/public without a name or an orgName', async () => {
    for (const url of ['/v1/config/public', '/v1/config/public?slug=demo-a']) {
      const res = await app.request(url);
      expect(res.status).toBe(200);
      const text = await res.text();
      const body = JSON.parse(text) as Record<string, unknown>;
      expect(body).not.toHaveProperty('name');
      expect(body).not.toHaveProperty('orgName');
      for (const name of [GYM.a, GYM.b, 'Demo Manifest A', 'Demo Bootstrap Name'])
        expect(text).not.toContain(name);
    }
  });
});

describe("the gym's settings on GET /v1/me", () => {
  let token = { a: '', b: '' };
  let logged: string[] = [];

  const readMe = (key: 'a' | 'b') =>
    app.request('/v1/me', { headers: { authorization: `Bearer ${token[key]}` } });

  const refused = async (res: Response, name: string) => {
    expect(res.status).toBe(500);
    expect(await res.json()).toMatchObject({ code: 'INTERNAL' });
    expect(logged).toHaveLength(1);
    expect(JSON.parse(logged[0] ?? '')).toMatchObject({
      event: 'api_error',
      route: '/v1/me',
      status: 500,
      errors: expect.arrayContaining([expect.objectContaining({ name })]) as unknown,
    });
  };

  beforeEach(async () => {
    token = { a: (await login('a')).accessToken, b: (await login('b')).accessToken };
    resetRegistryCache();
    logged = [];
    vi.spyOn(console, 'error').mockImplementation((line: string) => void logged.push(line));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.mocked(resolvePrincipal).mockReset();
    resetRegistryCache();
  });

  it('uses the default settings for a gym that has none, and logs no error', async () => {
    const res = await readMe('b');
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ currencyPref: 'AED' });
    expect(logged).toEqual([]);
  });

  it('says once which gym uses the default settings', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const fresh = buildApp({
      db,
      manifest: bootstrap,
      env: {
        JWT_ACCESS_SECRET: 'a-test-jwt-access-secret-that-is-long-enough',
        AI_MODE: 'fallback',
      },
    });
    for (const key of ['a', 'b', 'b'] as const) {
      const res = await fresh.request('/v1/me', {
        headers: { authorization: `Bearer ${token[key]}` },
      });
      expect(res.status).toBe(200);
    }
    expect(warn.mock.calls.map(([line]) => JSON.parse(String(line)) as unknown)).toEqual([
      { level: 'warn', event: 'default_settings_used', orgId: orgId.b },
    ]);
  });

  it('answers 500 and logs which settings of which gym are not valid, never their values', async () => {
    const own = eq(schema.tenantConfigs.orgId, orgId.a);
    const wrong = {
      ...manifestA,
      currency: 'planted-currency',
      branding: { ...manifestA.branding, colors: { primary: 'planted-colour', accent: '#112233' } },
      extra: 'planted-extra',
    };
    await db.update(schema.tenantConfigs).set({ manifest: wrong }).where(own);
    try {
      await refused(await readMe('a'), 'InvalidTenantConfigError');
      expect(JSON.parse(logged[0] ?? '')).toMatchObject({
        errors: [
          { orgId: orgId.a, settings: ['branding.colors.primary', 'currency', 'extra'] },
          { name: 'ZodError' },
        ],
      });
      expect(logged[0]).not.toContain('planted');
    } finally {
      await db.update(schema.tenantConfigs).set({ manifest: manifestA }).where(own);
    }
  });

  it('answers 500 and logs it when the settings cannot be read', async () => {
    await db.execute(sql`alter table tenant_configs rename to tenant_configs_away`);
    try {
      await refused(await readMe('a'), 'DrizzleQueryError');
    } finally {
      await db.execute(sql`alter table tenant_configs_away rename to tenant_configs`);
    }
  });

  const renewWith = async (refreshToken: string) =>
    app.request('/v1/auth/refresh', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY,
      },
      body: JSON.stringify({ refreshToken }),
    });

  const withoutSettings = async <T>(run: () => Promise<T>): Promise<T> => {
    resetRegistryCache();
    await db.execute(sql`alter table tenant_configs rename to tenant_configs_away`);
    try {
      return await run();
    } finally {
      await db.execute(sql`alter table tenant_configs_away rename to tenant_configs`);
    }
  };

  const agoIso = (ms: number) => new Date(Date.now() - ms).toISOString();

  it('a renewal with a used token is answered without reading the account', async () => {
    const { refreshToken } = await login('a');
    const renewed = (await (await renewWith(refreshToken)).json()) as Tokens;
    await db
      .update(schema.sessions)
      .set({ revokedAt: agoIso(60_000) })
      .where(isNotNull(schema.sessions.revokedAt));
    const used = await withoutSettings(() => renewWith(refreshToken));
    expect(used.status).toBe(401);
    expect(await used.json()).toMatchObject({ code: 'REUSE_DETECTED' });
    expect((await renewWith(renewed.refreshToken)).status).toBe(401);
  });

  it('a renewal with an expired token is answered without reading the account', async () => {
    const { refreshToken } = await login('a');
    await db.update(schema.sessions).set({ expiresAt: agoIso(1000) });
    const expired = await withoutSettings(() => renewWith(refreshToken));
    expect(expired.status).toBe(401);
    expect(await expired.json()).toMatchObject({ code: 'AUTH_REQUIRED' });
  });

  it('of two renewals with the same token, the slower one does not end the session', async () => {
    const { refreshToken } = await login('a');
    let winner: Tokens | undefined;
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() });
    vi.mocked(resolvePrincipal).mockImplementationOnce(async (...args) => {
      winner = (await (await renewWith(refreshToken)).json()) as Tokens;
      vi.setSystemTime(Date.now() + 11_000);
      return resolvePrincipal(...args);
    });
    try {
      const slower = await renewWith(refreshToken);
      expect(slower.status).toBe(401);
      expect(await slower.json()).toMatchObject({ code: 'REFRESH_RACE' });
      expect((await renewWith(winner?.refreshToken ?? '')).status).toBe(200);
    } finally {
      vi.useRealTimers();
    }
  });

  it('a renewal needs one account read', async () => {
    const { refreshToken, me } = await login('a');
    vi.mocked(resolvePrincipal).mockImplementationOnce(async (...args) => {
      const account = await resolvePrincipal(...args);
      vi.mocked(resolvePrincipal).mockRejectedValueOnce(new Error('the account cannot be read'));
      return account;
    });
    const renewed = await renewWith(refreshToken);
    expect(renewed.status).toBe(200);
    expect(((await renewed.json()) as Tokens).me).toEqual(me);
  });

  it.each([
    ['account', 'memberships'],
    ['settings', 'tenant_configs'],
  ])(
    'a renewal whose %s read fails can be sent again with the same token',
    async (_read, table) => {
      const { refreshToken } = await login('a');
      resetRegistryCache();
      const renew = () => renewWith(refreshToken);
      const away = sql.identifier(`${table}_away`);
      await db.execute(sql`alter table ${sql.identifier(table)} rename to ${away}`);
      try {
        expect((await renew()).status).toBe(500);
      } finally {
        await db.execute(sql`alter table ${away} rename to ${sql.identifier(table)}`);
      }
      const again = await renew();
      expect(again.status).toBe(200);
      expect(((await again.json()) as Tokens).refreshToken).not.toBe(refreshToken);
    },
  );
});
