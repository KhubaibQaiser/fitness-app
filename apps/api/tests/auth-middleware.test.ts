import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { and, desc, eq, isNotNull, isNull } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { Hono } from 'hono';
import { beforeAll, describe, expect, it } from 'vitest';
import { SESSION_HINT_COOKIE, TOKEN_TRANSPORT_BODY, TOKEN_TRANSPORT_HEADER } from '@gymos/core';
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
const WEB_ORIGIN = 'https://web.gymos.test';
const env = {
  JWT_ACCESS_SECRET: 'a-test-jwt-access-secret-that-is-long-enough',
  WEB_ORIGIN,
} as const;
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
    headers: { 'content-type': 'application/json', [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  expect(res.status).toBe(200);
  return (await res.json()) as Tokens;
};

const refresh = async (refreshToken: string): Promise<Response> =>
  await app.request('/v1/auth/refresh', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });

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
  gate.get('/v1/session', (c) => c.json({ sessionId: c.get('sessionId') }));
  gate.get('/v1/probe', (c) => c.json({ userId: c.get('principal').userId }));
  gate.post('/v1/probe', (c) => c.json({ userId: c.get('principal').userId }));
  gate.get('/v1/config/public', (c) => c.json({ open: true }));
  // Anything else that gets past the gate answers 200, so a public path shows as "let through".
  gate.all('*', (c) => c.json({ passed: true }));
});

const PUBLIC_PATHS = [
  '/v1/config/public',
  '/v1/auth/login',
  '/v1/auth/refresh',
  '/v1/auth/logout',
  '/v1/auth/signup/coach/start',
  '/v1/auth/signup/coach/confirm',
  '/v1/auth/signup/coach/resend',
  '/v1/auth/password/forgot',
  '/v1/auth/password/reset',
];

const findCookie = (res: Response, name: string): string | undefined =>
  res.headers.getSetCookie().find((line) => line.startsWith(`${name}=`));

describe('/v1 auth middleware (ADR-0029 Z6)', () => {
  it('is wired into buildApp: GET /v1/me without a token gets 401 AUTH_REQUIRED', async () => {
    await expectProblem(
      await app.request('/v1/me'),
      401,
      'AUTH_REQUIRED',
      'Sign in to use the app',
    );
  });

  it('lets exactly the public paths through without a token', async () => {
    for (const p of PUBLIC_PATHS) {
      for (const method of ['GET', 'POST']) {
        const res = await gate.request(p, { method });
        expect(res.status, `${method} ${p}`).toBe(200);
      }
    }
    for (const p of ['/v1/config/public/', '/v1/auth/login/extra', '/v1/config/publicx']) {
      await expectProblem(await gate.request(p), 401, 'AUTH_REQUIRED', 'Sign in to use the app');
    }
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

  it('answers a rotated session with 401 and leaves the cookies of the new one alone', async () => {
    const { accessToken, refreshToken } = await login();
    expect((await refresh(refreshToken)).status).toBe(200);
    const res = await gate.request('/v1/probe', {
      headers: { cookie: `gymos_access=${accessToken}` },
    });
    expect(res.headers.getSetCookie()).toEqual([]);
    await expectProblem(res, 401, 'AUTH_REQUIRED', 'Session expired. Please sign in again');
  });

  it('answers an ended session with 401, and its next refresh clears the cookies and the hint', async () => {
    const { accessToken, refreshToken } = await login();
    const other = await login();
    const out = await app.request('/v1/auth/logout-all', {
      method: 'POST',
      headers: { authorization: `Bearer ${other.accessToken}` },
    });
    expect(out.status).toBe(200);

    const refused = await gate.request('/v1/probe', {
      headers: { cookie: `gymos_access=${accessToken}` },
    });
    expect(refused.headers.getSetCookie()).toEqual([]);
    expect(refused.status).toBe(401);

    const res = await refresh(refreshToken);
    for (const name of ['gymos_access', 'gymos_refresh', SESSION_HINT_COOKIE]) {
      expect(findCookie(res, name), name).toMatch(/Max-Age=0/i);
    }
    await expectProblem(res, 401, 'AUTH_REQUIRED', 'Session expired. Please sign in again');
  });

  it('checks the token and the session before the site: cross-site POSTs with a dead session or a bad JWT get 401', async () => {
    const { accessToken, refreshToken } = await login();
    const out = await app.request('/v1/auth/logout', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    expect(out.status).toBe(200);
    for (const token of [accessToken, 'not-a-jwt']) {
      await expectProblem(
        await gate.request('/v1/probe', {
          method: 'POST',
          headers: { authorization: `Bearer ${token}`, 'sec-fetch-site': 'cross-site' },
        }),
        401,
        'AUTH_REQUIRED',
        'Session expired. Please sign in again',
      );
    }
  });

  it('answers a cross-site POST with no token with 401, not 403: auth is checked first', async () => {
    await expectProblem(
      await gate.request('/v1/probe', {
        method: 'POST',
        headers: { 'sec-fetch-site': 'cross-site' },
      }),
      401,
      'AUTH_REQUIRED',
      'Sign in to use the app',
    );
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

  it.each([
    ['another site', { origin: 'https://evil.example' }, 403],
    ['an opaque origin', { origin: 'null' }, 403],
    ['our site', { origin: WEB_ORIGIN }, 200],
    ['a cookie with no origin', {}, 403],
  ])('without the same-site mark, a cookie request from %s', async (_name, headers, status) => {
    const { accessToken } = await login();
    const res = await gate.request('/v1/probe', {
      method: 'POST',
      headers: { ...headers, cookie: `gymos_access=${accessToken}` },
    });
    expect(res.status).toBe(status);
  });

  it('without the same-site mark, refuses another origin even with a Bearer token', async () => {
    const { accessToken } = await login();
    await expectProblem(
      await gate.request('/v1/probe', {
        method: 'POST',
        headers: { authorization: `Bearer ${accessToken}`, origin: 'https://evil.example' },
      }),
      403,
      'CROSS_SITE_BLOCKED',
      'Cross-site requests are not allowed',
    );
  });

  it.each(['login', 'refresh', 'logout', 'password/forgot', 'signup/coach/start'])(
    'refuses another origin on /v1/auth/%s',
    async (route) => {
      await expectProblem(
        await app.request(`/v1/auth/${route}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', origin: 'https://evil.example' },
          body: '{}',
        }),
        403,
        'CROSS_SITE_BLOCKED',
        'Cross-site requests are not allowed',
      );
    },
  );

  it('signs in a phone, which sends no cookie, no origin and no same-site mark', async () => {
    expect((await login()).accessToken).not.toBe('');
  });

  it('refuses a renewal by cookie that names no origin', async () => {
    const { refreshToken } = await login();
    const res = await app.request('/v1/auth/refresh', {
      method: 'POST',
      headers: { cookie: `gymos_refresh=${refreshToken}` },
    });
    expect(res.status).toBe(403);
  });

  it.each([
    ['a form', 'application/x-www-form-urlencoded', 415],
    ['plain text', 'text/plain', 415],
    ['JSON with a charset', 'application/json; charset=utf-8', 200],
  ])('takes only JSON bodies: %s', async (_name, type, status) => {
    const { accessToken } = await login();
    const headers = { 'content-type': type };
    const signedIn = await gate.request('/v1/probe', {
      method: 'POST',
      headers: { ...headers, authorization: `Bearer ${accessToken}` },
      body: '{}',
    });
    expect(signedIn.status).toBe(status);
    const signIn = await app.request('/v1/auth/login', {
      method: 'POST',
      headers,
      body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
    });
    expect(signIn.status).toBe(status);
  });

  it.each([{}, { 'content-length': '0' }, { 'transfer-encoding': 'chunked' }])(
    'takes a save with no body however a proxy frames it: %o',
    async (framing) => {
      const { accessToken } = await login();
      const res = await gate.request('/v1/probe', {
        method: 'POST',
        headers: { ...framing, authorization: `Bearer ${accessToken}` },
      });
      expect(res.status).toBe(200);
    },
  );

  it('refuses a body that names no type', async () => {
    const res = await app.request('/v1/auth/login', {
      method: 'POST',
      headers: { 'content-length': '2' },
      body: new Uint8Array([123, 125]),
    });
    expect(res.status).toBe(415);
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

describe('the session id on the context', () => {
  it('is the id of the session the access token belongs to', async () => {
    const { accessToken, refreshToken } = await login();
    const [row] = await db
      .select({ id: schema.sessions.id })
      .from(schema.sessions)
      .where(
        eq(
          schema.sessions.refreshTokenHash,
          createHash('sha256').update(refreshToken).digest('base64url'),
        ),
      );
    const res = await gate.request('/v1/session', {
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(await res.json()).toEqual({ sessionId: row?.id });
  });
});

describe(`${SESSION_HINT_COOKIE} cookie (ADR-0029 Z3)`, () => {
  const parseHint = (line: string | undefined) => {
    expect(line).toBeDefined();
    const match = new RegExp(`^${SESSION_HINT_COOKIE}=(\\d+)\\.(\\d+);`).exec(line ?? '');
    expect(match, line).not.toBeNull();
    const maxAge = /Max-Age=(\d+)/i.exec(line ?? '');
    return {
      accessExp: Number(match?.[1]),
      sessionExp: Number(match?.[2]),
      maxAge: Number(maxAge?.[1]),
    };
  };

  const expectHint = (res: Response, tokens: Tokens) => {
    const line = findCookie(res, SESSION_HINT_COOKIE);
    const hint = parseHint(line);
    const nowSec = Math.floor(Date.now() / 1000);
    // Access token lives 15 minutes; the session about 30 days.
    expect(Math.abs(hint.accessExp - (nowSec + 15 * 60))).toBeLessThanOrEqual(5);
    expect(hint.sessionExp - nowSec).toBeGreaterThan(29 * 24 * 3600);
    expect(Math.abs(hint.maxAge - (hint.sessionExp - nowSec))).toBeLessThanOrEqual(5);
    // Max-Age matches the refresh cookie's: both are the session's remaining life.
    const refresh = findCookie(res, 'gymos_refresh');
    expect(/Max-Age=(\d+)/i.exec(refresh ?? '')?.[1]).toBe(String(hint.maxAge));
    expect(line).toMatch(/; Path=\/(;|$)/);
    expect(line).toMatch(/; SameSite=Lax(;|$)/);
    expect(line).not.toMatch(/HttpOnly/i);
    expect(line).not.toMatch(/Secure/i);
    // Only the two expiries: no token in it.
    expect(line).not.toContain(tokens.accessToken);
    expect(line).not.toContain(tokens.refreshToken);
    return hint;
  };

  it('login and refresh set the hint with the expiries and attributes; the hint holds no token', async () => {
    const res = await app.request('/v1/auth/login', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY,
      },
      body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
    });
    expect(res.status).toBe(200);
    const tokens = (await res.json()) as Tokens;
    expectHint(res, tokens);

    const refreshed = await app.request('/v1/auth/refresh', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY,
      },
      body: JSON.stringify({ refreshToken: tokens.refreshToken }),
    });
    expect(refreshed.status).toBe(200);
    expectHint(refreshed, (await refreshed.json()) as Tokens);
  });

  it('is Secure over https, like the session cookies', async () => {
    const res = await app.request('/v1/auth/login', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY,
        'x-forwarded-proto': 'https',
      },
      body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
    });
    expect(res.status).toBe(200);
    expect(findCookie(res, SESSION_HINT_COOKIE)).toMatch(/; Secure(;|$)/);
  });

  it('logout and a failed refresh clear the hint with the session cookies', async () => {
    const { refreshToken } = await login();
    const out = await app.request('/v1/auth/logout', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    expect(out.status).toBe(200);
    const failed = await app.request('/v1/auth/refresh', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY,
      },
      body: JSON.stringify({ refreshToken: 'not-a-real-token' }),
    });
    expect(failed.status).toBe(401);
    for (const res of [out, failed]) {
      for (const name of ['gymos_access', 'gymos_refresh', SESSION_HINT_COOKIE]) {
        const cleared = findCookie(res, name);
        expect(cleared, name).toBeDefined();
        expect(cleared).toMatch(/Max-Age=0/i);
        expect(cleared).toMatch(/Path=\//);
      }
    }
  });

  const expectAllCleared = (res: Response) => {
    for (const name of ['gymos_access', 'gymos_refresh', SESSION_HINT_COOKIE]) {
      const cleared = findCookie(res, name);
      expect(cleared, name).toBeDefined();
      expect(cleared).toMatch(/Max-Age=0/i);
      expect(cleared).toMatch(/Path=\//);
    }
  };

  it('a refresh with no token clears the hint with the session cookies', async () => {
    const res = await app.request('/v1/auth/refresh', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY,
      },
      body: '{}',
    });
    await expectProblem(res, 401, 'AUTH_REQUIRED', 'Missing refresh token');
    expectAllCleared(res);
  });

  it('a reused refresh token (outside the grace window) clears the hint with the session cookies', async () => {
    const { refreshToken } = await login();
    const rotated = await app.request('/v1/auth/refresh', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY,
      },
      body: JSON.stringify({ refreshToken }),
    });
    expect(rotated.status).toBe(200);
    // Age the rotation past the reuse grace window, so the old token's reuse reads as theft.
    await db
      .update(schema.sessions)
      .set({ revokedAt: new Date(Date.now() - 60_000).toISOString() })
      .where(and(eq(schema.sessions.userId, userId), isNotNull(schema.sessions.revokedAt)));
    const reused = await app.request('/v1/auth/refresh', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY,
      },
      body: JSON.stringify({ refreshToken }),
    });
    expectAllCleared(reused);
    await expectProblem(
      reused,
      401,
      'REUSE_DETECTED',
      'Refresh token reused. All sessions revoked for safety',
    );
  });

  it('logout-all clears the hint with the session cookies', async () => {
    const { accessToken } = await login();
    const res = await app.request('/v1/auth/logout-all', {
      method: 'POST',
      headers: { authorization: `Bearer ${accessToken}`, 'content-type': 'application/json' },
      body: '{}',
    });
    expect(res.status).toBe(200);
    expectAllCleared(res);
  });
});

describe('body tokens only for native (ADR-0029 Z1)', () => {
  const native = { [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY };
  const json = { 'content-type': 'application/json' };

  const post = (path: string, headers: Record<string, string>, body: unknown) =>
    app.request(path, {
      method: 'POST',
      headers: { ...json, ...headers },
      body: JSON.stringify(body),
    });

  /** The `name=value` pair of a Set-Cookie line, ready to send back as a Cookie header. */
  const cookiePair = (res: Response, name: string): string => {
    const line = findCookie(res, name);
    expect(line, name).toBeDefined();
    return (line ?? '').split(';')[0] ?? '';
  };

  const expectNoBodyTokens = async (res: Response) => {
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body).not.toHaveProperty('accessToken');
    expect(body).not.toHaveProperty('refreshToken');
    expect(body).toHaveProperty('me');
    expect(body).toHaveProperty('expiresIn');
    // Web still gets its session through the cookies.
    expect(findCookie(res, 'gymos_access')).toBeDefined();
    expect(findCookie(res, 'gymos_refresh')).toBeDefined();
  };

  const expectBodyTokens = async (res: Response): Promise<Tokens> => {
    expect(res.status).toBe(200);
    const body = (await res.json()) as Partial<Tokens>;
    expect(typeof body.accessToken).toBe('string');
    expect(typeof body.refreshToken).toBe('string');
    return body as Tokens;
  };

  it('a web login (no header) returns no tokens in the body', async () => {
    await expectNoBodyTokens(
      await post('/v1/auth/login', {}, { email: EMAIL, password: PASSWORD }),
    );
  });

  it('a web refresh by cookie returns no tokens in the body', async () => {
    const signedIn = await post('/v1/auth/login', {}, { email: EMAIL, password: PASSWORD });
    const refreshed = await post(
      '/v1/auth/refresh',
      { cookie: cookiePair(signedIn, 'gymos_refresh'), 'sec-fetch-site': 'same-origin' },
      {},
    );
    await expectNoBodyTokens(refreshed);
  });

  it('a refresh token read from a cookie is never echoed, even with the header', async () => {
    const signedIn = await post('/v1/auth/login', {}, { email: EMAIL, password: PASSWORD });
    const cookie = cookiePair(signedIn, 'gymos_refresh');
    const refreshed = await post(
      '/v1/auth/refresh',
      { ...native, cookie, 'sec-fetch-site': 'same-origin' },
      {},
    );
    const text = await refreshed.clone().text();
    expect(text).not.toContain(cookie.split('=')[1]);
    await expectNoBodyTokens(refreshed);
  });

  it('the header with a session cookie gets no body tokens', async () => {
    const signedIn = await post('/v1/auth/login', {}, { email: EMAIL, password: PASSWORD });
    const cookie = cookiePair(signedIn, 'gymos_access');
    await expectNoBodyTokens(
      await post(
        '/v1/auth/login',
        { ...native, cookie, 'sec-fetch-site': 'same-origin' },
        { email: EMAIL, password: PASSWORD },
      ),
    );
  });

  it('a native login and a body refresh with the header return both tokens', async () => {
    const tokens = await expectBodyTokens(
      await post('/v1/auth/login', native, { email: EMAIL, password: PASSWORD }),
    );
    const rotated = await expectBodyTokens(
      await post('/v1/auth/refresh', native, { refreshToken: tokens.refreshToken }),
    );
    expect(rotated.refreshToken).not.toBe(tokens.refreshToken);
  });

  it('a body refresh without the header returns no tokens in the body', async () => {
    const tokens = await expectBodyTokens(
      await post('/v1/auth/login', native, { email: EMAIL, password: PASSWORD }),
    );
    await expectNoBodyTokens(
      await post('/v1/auth/refresh', {}, { refreshToken: tokens.refreshToken }),
    );
  });
});

describe('session caps (ADR-0029 Z4)', () => {
  const DAY_MS = 24 * 3600 * 1000;
  const nativeRefresh = (refreshToken: string) =>
    app.request('/v1/auth/refresh', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY,
      },
      body: JSON.stringify({ refreshToken }),
    });

  /** Sign in, refresh once, then move the sign-in (the family's first row) `startDaysAgo` back. */
  const agedFamily = async (startDaysAgo: number): Promise<Tokens & { signInMs: number }> => {
    const first = await login();
    const rotated = await nativeRefresh(first.refreshToken);
    expect(rotated.status).toBe(200);
    const tokens = (await rotated.json()) as Tokens;
    const signInMs = Date.now() - startDaysAgo * DAY_MS;
    const [live] = await db
      .select({ familyId: schema.sessions.familyId })
      .from(schema.sessions)
      .where(isNull(schema.sessions.revokedAt))
      .orderBy(desc(schema.sessions.createdAt))
      .limit(1);
    if (!live) throw new Error('live session not found');
    await db
      .update(schema.sessions)
      .set({ createdAt: new Date(signInMs).toISOString() })
      .where(eq(schema.sessions.id, live.familyId));
    return { ...tokens, signInMs };
  };

  it('a refresh near the absolute end caps the hint sessionExp and both Max-Ages at the family end', async () => {
    const { refreshToken, signInMs } = await agedFamily(29);
    const res = await nativeRefresh(refreshToken);
    expect(res.status).toBe(200);
    const familyEndSec = Math.floor((signInMs + 30 * DAY_MS) / 1000);
    const hint = findCookie(res, SESSION_HINT_COOKIE) ?? '';
    const sessionExp = Number(new RegExp(`^${SESSION_HINT_COOKIE}=\\d+\\.(\\d+);`).exec(hint)?.[1]);
    expect(Math.abs(sessionExp - familyEndSec)).toBeLessThanOrEqual(1);
    const remainingSec = familyEndSec - Math.floor(Date.now() / 1000);
    for (const line of [hint, findCookie(res, 'gymos_refresh') ?? '']) {
      const maxAge = Number(/Max-Age=(\d+)/i.exec(line)?.[1]);
      expect(Math.abs(maxAge - remainingSec)).toBeLessThanOrEqual(5);
    }
  });

  it('a family past 30 days cannot refresh, and the refusal clears the cookies', async () => {
    const { accessToken, refreshToken } = await agedFamily(31);
    const res = await nativeRefresh(refreshToken);
    for (const name of ['gymos_access', 'gymos_refresh', SESSION_HINT_COOKIE]) {
      expect(findCookie(res, name), name).toMatch(/Max-Age=0/i);
    }
    await expectProblem(res, 401, 'AUTH_REQUIRED', 'Session expired. Please sign in again');

    const probe = await gate.request('/v1/probe', {
      headers: { authorization: `Bearer ${accessToken}` },
    });
    await expectProblem(probe, 401, 'AUTH_REQUIRED', 'Session expired. Please sign in again');
  });
});

describe('an account that lost its last membership, or was deleted', () => {
  const now = () => new Date().toISOString();
  const revokeMembership = (id: string) =>
    db
      .update(schema.memberships)
      .set({ revokedAt: now() })
      .where(eq(schema.memberships.userId, id));
  const deleteUser = (id: string) =>
    db.update(schema.users).set({ deletedAt: now() }).where(eq(schema.users.id, id));
  const endings = [
    ['its membership is revoked', revokeMembership],
    ['the user is deleted', deleteUser],
  ] as const;

  const addCoach = async (): Promise<{ id: string; email: string }> => {
    const email = `${randomUUID()}@demo-z6.local`;
    const [outlet] = await db.select().from(schema.outlets).limit(1);
    if (!outlet) throw new Error('outlet missing');
    const [user] = await db
      .insert(schema.users)
      .values({ email, name: 'Removed coach', passwordHash: await hashPassword(PASSWORD) })
      .returning();
    if (!user) throw new Error('user insert failed');
    await db
      .insert(schema.memberships)
      .values({ userId: user.id, role: 'COACH', orgId: outlet.orgId, outletId: outlet.id });
    await db.insert(schema.coaches).values({ userId: user.id });
    return { id: user.id, email };
  };

  const signIn = (email: string) =>
    app.request('/v1/auth/login', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY,
      },
      body: JSON.stringify({ email, password: PASSWORD }),
    });

  const sessionsOf = (id: string) =>
    db.select().from(schema.sessions).where(eq(schema.sessions.userId, id));

  const expectEnded = async (res: Response, id: string) => {
    await expectProblem(res, 401, 'AUTH_REQUIRED', 'Session expired. Please sign in again');
    const sessions = await sessionsOf(id);
    expect(sessions.length).toBeGreaterThan(0);
    expect(sessions.filter((row) => row.revokedAt === null)).toEqual([]);
  };

  it.each(endings)('ends its sessions, not the cookies, on a request when %s', async (_, end) => {
    const coach = await addCoach();
    const { accessToken } = (await (await signIn(coach.email)).json()) as Tokens;
    await signIn(coach.email);
    await end(coach.id);
    const res = await app.request('/v1/me', {
      headers: { cookie: `gymos_access=${accessToken}` },
    });
    expect(res.headers.getSetCookie()).toEqual([]);
    await expectEnded(res, coach.id);
  });

  it.each(endings)('is signed out by a refresh when %s', async (_, end) => {
    const coach = await addCoach();
    const { refreshToken } = (await (await signIn(coach.email)).json()) as Tokens;
    await end(coach.id);
    const res = await app.request('/v1/auth/refresh', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    const cookies = res.headers.getSetCookie();
    for (const name of ['gymos_access', 'gymos_refresh', SESSION_HINT_COOKIE]) {
      expect(cookies.find((line) => line.startsWith(`${name}=`))).toMatch(/Max-Age=0/i);
    }
    await expectEnded(res, coach.id);
  });

  it.each(endings)('cannot sign in, and gets no session, when %s', async (_, end) => {
    const coach = await addCoach();
    await end(coach.id);
    await expectProblem(
      await signIn(coach.email),
      401,
      'INVALID_CREDENTIALS',
      'Email or password is incorrect',
    );
    expect(await sessionsOf(coach.id)).toEqual([]);
  });

  it('leaves a coach with another live membership signed in', async () => {
    const coach = await addCoach();
    const { accessToken } = (await (await signIn(coach.email)).json()) as Tokens;
    await revokeMembership(coach.id);
    const [outlet] = await db.select().from(schema.outlets).limit(1);
    if (!outlet) throw new Error('outlet missing');
    await db
      .insert(schema.memberships)
      .values({ userId: coach.id, role: 'COACH', orgId: outlet.orgId, outletId: outlet.id });
    const res = await app.request('/v1/me', {
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(res.status).toBe(200);
  });
});
