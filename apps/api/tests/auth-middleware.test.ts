import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { Hono } from 'hono';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema, type Db } from '@gymos/db';
import { hashPassword } from '@gymos/modules/identity';
import {
  resetManifestCache,
  resetRegistryCache,
  tenantManifestSchema,
} from '@gymos/modules/tenancy';
import { buildApp, type App } from '../src/app';
import { createAuthMiddleware } from '../src/auth/middleware';
import { type GymosVars } from '../src/http';

/**
 * ADR-0029 Z6: pins the `/v1` auth gate's behaviour as it was inline in app.ts, so later lane Z
 * and T changes to `auth/middleware.ts` start from a known baseline.
 */
const pilot = tenantManifestSchema.parse(
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '../../../infra/tenants/pilot.json'), 'utf8'),
  ),
);
const env = { JWT_ACCESS_SECRET: 'a-test-jwt-access-secret-that-is-long-enough' } as const;
const PASSWORD = randomUUID();
const EMAIL = 'coach-1@demo-z6.local';

type Tokens = { accessToken: string; refreshToken: string };

let db: Db;
let app: App;
let userId = '';
// The middleware alone in front of two probe routes that echo the principal it set.
let gate: Hono<{ Variables: GymosVars }>;

const login = async (): Promise<Tokens> => {
  const res = await app.request('/v1/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  expect(res.status).toBe(200);
  return (await res.json()) as Tokens;
};

const expectProblem = async (res: Response, status: number, code: string, title: string) => {
  expect(res.status).toBe(status);
  expect(res.headers.get('content-type')).toContain('application/problem+json');
  const body = (await res.json()) as { code: string; title: string };
  expect(body.code).toBe(code);
  expect(body.title).toBe(title);
};

beforeAll(async () => {
  resetManifestCache();
  resetRegistryCache();
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, {
    migrationsFolder: path.resolve(import.meta.dirname, '../../../packages/db/migrations'),
  });
  db = pglite as unknown as Db;
  const [org] = await db.insert(schema.organizations).values({ name: 'Demo Gym Z6' }).returning();
  if (!org) throw new Error('org insert failed');
  const [outlet] = await db
    .insert(schema.outlets)
    .values({ orgId: org.id, name: 'Demo Gym Z6 Branch', timezone: 'Asia/Karachi' })
    .returning();
  if (!outlet) throw new Error('outlet insert failed');
  const [user] = await db
    .insert(schema.users)
    .values({
      email: EMAIL,
      name: 'Demo coach 1',
      locale: 'en',
      passwordHash: await hashPassword(PASSWORD),
    })
    .returning();
  if (!user) throw new Error('user insert failed');
  userId = user.id;
  await db
    .insert(schema.memberships)
    .values({ userId: user.id, role: 'COACH', orgId: org.id, outletId: outlet.id });
  await db.insert(schema.coaches).values({ userId: user.id });

  app = buildApp({ db, manifest: pilot, env: { ...env, AI_MODE: 'fallback' } });
  gate = new Hono<{ Variables: GymosVars }>();
  gate.use('/v1/*', createAuthMiddleware(db, env));
  gate.get('/v1/probe', (c) => c.json({ userId: c.get('principal').userId }));
  gate.post('/v1/probe', (c) => c.json({ userId: c.get('principal').userId }));
  gate.get('/v1/config/public', (c) => c.json({ open: true }));
});

describe('/v1 auth middleware (ADR-0029 Z6)', () => {
  it('is wired into buildApp: GET /v1/me without a token gets 401 AUTH_REQUIRED', async () => {
    await expectProblem(
      await app.request('/v1/me'),
      401,
      'AUTH_REQUIRED',
      'Sign in to use the app',
    );
  });

  it('lets the public paths through without a token', async () => {
    const res = await gate.request('/v1/config/public');
    expect(res.status).toBe(200);
  });

  it('answers a missing token with 401 AUTH_REQUIRED', async () => {
    await expectProblem(
      await gate.request('/v1/probe'),
      401,
      'AUTH_REQUIRED',
      'Sign in to use the app',
    );
    // An empty Bearer and an empty cookie count as missing.
    await expectProblem(
      await gate.request('/v1/probe', {
        headers: { authorization: 'Bearer ', cookie: 'gymos_access=' },
      }),
      401,
      'AUTH_REQUIRED',
      'Sign in to use the app',
    );
  });

  it('answers a token that fails JWT verification with 401 AUTH_REQUIRED', async () => {
    await expectProblem(
      await gate.request('/v1/probe', { headers: { authorization: 'Bearer not-a-jwt' } }),
      401,
      'AUTH_REQUIRED',
      'Session expired. Please sign in again',
    );
  });

  it('answers a dead session with 401 and clears both auth cookies', async () => {
    const { accessToken, refreshToken } = await login();
    const out = await app.request('/v1/auth/logout', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    expect(out.status).toBe(200);

    const res = await gate.request('/v1/probe', {
      headers: { authorization: `Bearer ${accessToken}` },
    });
    const cookies = res.headers.getSetCookie();
    for (const name of ['gymos_access', 'gymos_refresh']) {
      const cleared = cookies.find((line) => line.startsWith(`${name}=`));
      expect(cleared, name).toBeDefined();
      expect(cleared).toMatch(/Max-Age=0/i);
    }
    await expectProblem(res, 401, 'AUTH_REQUIRED', 'Session expired. Please sign in again');
  });

  it('blocks a cross-site non-GET with 403 CROSS_SITE_BLOCKED, and only that', async () => {
    const { accessToken } = await login();
    const auth = { authorization: `Bearer ${accessToken}` };
    for (const site of ['cross-site', 'same-site']) {
      await expectProblem(
        await gate.request('/v1/probe', {
          method: 'POST',
          headers: { ...auth, 'sec-fetch-site': site },
        }),
        403,
        'CROSS_SITE_BLOCKED',
        'Cross-site requests are not allowed',
      );
    }
    // GET is never checked; same-origin, none and a missing header pass on POST.
    const getCross = await gate.request('/v1/probe', {
      headers: { ...auth, 'sec-fetch-site': 'cross-site' },
    });
    expect(getCross.status).toBe(200);
    for (const headers of [
      { ...auth, 'sec-fetch-site': 'same-origin' },
      { ...auth, 'sec-fetch-site': 'none' },
      auth,
    ]) {
      const res = await gate.request('/v1/probe', { method: 'POST', headers });
      expect(res.status).toBe(200);
    }
  });

  it('sets the principal from a valid Bearer token or the access cookie', async () => {
    const { accessToken } = await login();
    for (const headers of [
      { authorization: `Bearer ${accessToken}` },
      { cookie: `gymos_access=${accessToken}` },
      // Bearer wins over the cookie.
      { authorization: `Bearer ${accessToken}`, cookie: 'gymos_access=not-a-jwt' },
    ]) {
      const res = await gate.request('/v1/probe', { headers });
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ userId });
    }
  });
});
