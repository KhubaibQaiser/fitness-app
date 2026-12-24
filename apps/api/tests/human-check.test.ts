import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { schema as s, seed, type Db } from '@gymos/db';
import { createMemoryEmailSender, hashPassword } from '@gymos/modules/identity';
import {
  resetManifestCache,
  resetRegistryCache,
  tenantManifestSchema,
} from '@gymos/modules/tenancy';
import { buildApp, type App } from '../src/app';
import { createHumanCheck, type HumanCheck } from '../src/human-check';

const PASSWORD = 'human-check-test-password';
const COACH = 'coach@pilot.local';
const SITE_KEY = '1x00000000000000000000AA';
const manifest = tenantManifestSchema.parse(
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '../../../infra/tenants/pilot.json'), 'utf8'),
  ),
);
const SIGNUP = {
  name: 'New Coach',
  email: 'new.coach@example.com',
  phone: '+923001112233',
  password: PASSWORD,
};

let db: Db;
let app: App;
const mail = createMemoryEmailSender();
const check = vi.fn<HumanCheck>();

const post = async (route: string, body: object, ip = '203.0.113.1'): Promise<Response> =>
  await app.request(`/v1/auth/${route}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-real-ip': ip },
    body: JSON.stringify(body),
  });
const answer = async (res: Response) => [
  res.status,
  ((await res.json()) as { code?: string }).code,
];
const env = {
  JWT_ACCESS_SECRET: 'a-test-jwt-access-secret-that-is-long-enough',
  AI_MODE: 'fallback',
  NODE_ENV: 'test',
  VERCEL: '1',
} as const;

beforeAll(async () => {
  resetManifestCache();
  resetRegistryCache();
  const pglite = drizzle(new PGlite(), { schema: s });
  await migrate(pglite, {
    migrationsFolder: path.resolve(import.meta.dirname, '../../../packages/db/migrations'),
  });
  db = pglite as unknown as Db;
  const { coachUserId } = await seed(db, {
    coachPasswordHash: await hashPassword(PASSWORD),
    tenantManifest: manifest as unknown as Record<string, unknown>,
    tenantSlug: manifest.slug,
  });
  expect(coachUserId).not.toBe('');
  app = buildApp({
    db,
    manifest,
    env: { ...env, TURNSTILE_SITE_KEY: SITE_KEY },
    mail,
    humanCheck: check,
  });
});

beforeEach(async () => {
  await db.delete(s.rateLimits);
  mail.sent.length = 0;
  check.mockReset().mockResolvedValue('passed');
});

describe.each([
  ['signup/coach/start', 'signup', SIGNUP],
  ['password/forgot', 'forgot', { email: COACH }],
])('%s', (route, action, body) => {
  it('sends no email without a token, and leaves the address its allowance', async () => {
    for (const n of [1, 2, 3, 4])
      expect(await answer(await post(route, body, `203.0.113.${n}`))).toEqual([
        403,
        'HUMAN_CHECK_REQUIRED',
      ]);
    expect(mail.sent).toHaveLength(0);
    expect((await post(route, { ...body, humanToken: 't' }, '203.0.113.9')).status).toBe(200);
    expect(check).toHaveBeenCalledExactlyOnceWith('t', action);
    expect(mail.sent).toHaveLength(1);
  });

  it.each([
    ['refused', 403, 'HUMAN_CHECK_FAILED'],
    ['unavailable', 503, 'HUMAN_CHECK_UNAVAILABLE'],
  ] as const)('sends no email when the check is %s', async (verdict, status, code) => {
    check.mockResolvedValue(verdict);
    expect(await answer(await post(route, { ...body, humanToken: 't' }))).toEqual([status, code]);
    expect(mail.sent).toHaveLength(0);
  });
});

describe('sign in', () => {
  const wrong = { email: COACH, password: 'not-the-password' };
  const right = { email: COACH, password: PASSWORD };

  it('asks for the check after repeated failures on an account', async () => {
    for (const n of [1, 2, 3])
      expect(await answer(await post('login', wrong, `203.0.113.${n}`))).toEqual([
        401,
        'INVALID_CREDENTIALS',
      ]);
    expect(await answer(await post('login', right, '203.0.113.4'))).toEqual([
      403,
      'HUMAN_CHECK_REQUIRED',
    ]);
    expect(check).not.toHaveBeenCalled();
    expect((await post('login', { ...right, humanToken: 't' }, '203.0.113.4')).status).toBe(200);
    expect(check).toHaveBeenCalledExactlyOnceWith('t', 'signin');
    expect((await post('login', right, '203.0.113.4')).status).toBe(200);
  });

  it('asks for the check after repeated failures from an address', async () => {
    for (const n of [1, 2, 3])
      await post('login', { ...wrong, email: `nobody${n}@example.com` }, '203.0.113.7');
    expect(await answer(await post('login', right, '203.0.113.7'))).toEqual([
      403,
      'HUMAN_CHECK_REQUIRED',
    ]);
    expect((await post('login', right, '203.0.113.8')).status).toBe(200);
  });

  it('keeps asking an address after one good sign-in', async () => {
    for (const n of [1, 2, 3])
      await post('login', { ...wrong, email: `nobody${n}@example.com` }, '203.0.113.7');
    expect((await post('login', { ...right, humanToken: 't' }, '203.0.113.7')).status).toBe(200);
    expect((await post('login', right, '203.0.113.7')).status).toBe(403);
  });

  it('forgets old failures', async () => {
    for (const n of [1, 2, 3]) await post('login', wrong, `203.0.113.${n}`);
    await db
      .update(s.rateLimits)
      .set({ windowStart: new Date(Date.now() - 15 * 60_000 - 1000).toISOString() });
    expect((await post('login', right, '203.0.113.4')).status).toBe(200);
  });

  it('counts only recent failures', async () => {
    for (const n of [1, 2, 3]) {
      await post('login', { ...wrong, email: `nobody${n}@example.com` }, '203.0.113.7');
      await db
        .update(s.rateLimits)
        .set({ windowStart: sql`${s.rateLimits.windowStart} - interval '10 minutes'` });
    }
    expect((await post('login', right, '203.0.113.7')).status).toBe(200);
  });

  it('counts no password attempt when the check is refused', async () => {
    for (const n of [1, 2, 3]) await post('login', wrong, `203.0.113.${n}`);
    check.mockResolvedValue('refused');
    for (const n of [4, 5, 6, 7])
      expect(
        await answer(await post('login', { ...wrong, humanToken: 't' }, `203.0.113.${n}`)),
      ).toEqual([403, 'HUMAN_CHECK_FAILED']);
    check.mockResolvedValue('passed');
    expect((await post('login', { ...right, humanToken: 't' }, '203.0.113.8')).status).toBe(200);
  });
});

it('gives the site key to the app before sign-in, and none where the check is off', async () => {
  const read = async (from: App): Promise<unknown> =>
    await (await from.request('/v1/config/public')).json();
  expect(await read(app)).toMatchObject({ turnstileSiteKey: SITE_KEY });
  expect(await read(buildApp({ db, manifest, env, mail }))).not.toHaveProperty('turnstileSiteKey');
});

it('asks for nothing where the check is off', async () => {
  app = buildApp({ db, manifest, env, mail });
  expect((await post('password/forgot', { email: COACH })).status).toBe(200);
});

describe('the live app', () => {
  const fetcher = vi.fn<typeof fetch>();
  const says = (hostname: string) =>
    fetcher.mockResolvedValueOnce(Response.json({ success: true, action: 'forgot', hostname }));
  beforeAll(() => {
    vi.stubGlobal('fetch', fetcher);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    app = buildApp({
      db,
      manifest,
      env: {
        ...env,
        NODE_ENV: 'production',
        OTP_PEPPER: 'test-otp-pepper-at-least-32-characters!!',
        WEB_ORIGIN: 'https://web.gymos.test',
        TURNSTILE_SITE_KEY: SITE_KEY,
        TURNSTILE_SECRET_KEY: 'the-secret',
      },
      mail,
    });
  });
  afterAll(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('takes a token from our own address, and none from another', async () => {
    const ask = async () =>
      await answer(await post('password/forgot', { email: COACH, humanToken: 't' }));
    says('other.example');
    expect(await ask()).toEqual([403, 'HUMAN_CHECK_FAILED']);
    expect(mail.sent).toHaveLength(0);
    says('web.gymos.test');
    expect(await ask()).toEqual([200, undefined]);
    expect(mail.sent).toHaveLength(1);
  });
});

describe('createHumanCheck', () => {
  const fetcher = vi.fn<typeof fetch>();
  const human = createHumanCheck({
    secret: 'the-secret',
    live: true,
    webOrigin: 'https://web.gymos.test',
    fetcher,
  });
  const says = (body: object, status = 200) =>
    fetcher.mockResolvedValueOnce(Response.json(body, { status }));
  beforeEach(() => {
    fetcher.mockReset();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => vi.restoreAllMocks());

  it('asks Cloudflare with the secret and the token', async () => {
    says({ success: true, action: 'signup', hostname: 'web.gymos.test' });
    expect(await human('tok', 'signup')).toBe('passed');
    const [url, init] = fetcher.mock.calls[0] ?? [];
    expect(url).toBe('https://challenges.cloudflare.com/turnstile/v0/siteverify');
    expect(JSON.parse(init?.body as string)).toEqual({ secret: 'the-secret', response: 'tok' });
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it('refuses a token made for another form, a used one and a wrong one', async () => {
    says({ success: true, action: 'forgot', hostname: 'web.gymos.test' });
    expect(await human('tok', 'signup')).toBe('refused');
    says({ success: false, 'error-codes': ['timeout-or-duplicate'] });
    expect(await human('tok', 'signup')).toBe('refused');
    says({ success: false, 'error-codes': ['invalid-input-response'] });
    expect(await human('tok', 'signup')).toBe('refused');
  });

  it('refuses a live token from another site, and one where our own address is not known', async () => {
    says({ success: true, action: 'signup', hostname: 'other.example' });
    expect(await human('tok', 'signup')).toBe('refused');
    expect(vi.mocked(console.error).mock.calls[0]?.[1]).toMatchObject({
      hostname: 'other.example',
    });
    says({ success: true, action: 'signup' });
    const unset = createHumanCheck({ secret: 'the-secret', live: true, fetcher });
    expect(await unset('tok', 'signup')).toBe('refused');
  });

  it('refuses a live token that names no form; the local test keys never name one', async () => {
    says({ success: true, hostname: 'web.gymos.test' });
    expect(await human('tok', 'signup')).toBe('refused');
    says({ success: true, hostname: 'example.com' });
    const local = createHumanCheck({ secret: 'the-secret', live: false, fetcher });
    expect(await local('tok', 'signup')).toBe('passed');
  });

  it('says it is unavailable, and logs no secret or token, when Cloudflare cannot answer', async () => {
    fetcher.mockRejectedValueOnce(new TypeError('fetch failed'));
    expect(await human('tok', 'signup')).toBe('unavailable');
    says({ success: false, 'error-codes': ['invalid-input-secret'] });
    expect(await human('tok', 'signup')).toBe('unavailable');
    says({ unexpected: true });
    expect(await human('tok', 'signup')).toBe('unavailable');
    fetcher.mockResolvedValueOnce(new Response('<html>', { status: 502 }));
    expect(await human('tok', 'signup')).toBe('unavailable');
    const logged = JSON.stringify(vi.mocked(console.error).mock.calls);
    expect(vi.mocked(console.error)).toHaveBeenCalledTimes(4);
    expect(logged).not.toContain('the-secret');
    expect(logged).not.toContain('"tok"');
    expect(logged).not.toContain('<html>');
    expect(vi.mocked(console.error).mock.calls[0]?.[1]).toStrictEqual({
      operation: 'auth.humanCheck',
      action: 'signup',
      cause: { name: 'TypeError' },
    });
  });
});
