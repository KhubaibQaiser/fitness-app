import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { inspect } from 'node:util';
import { PGlite } from '@electric-sql/pglite';
import { DrizzleQueryError, eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { TOKEN_TRANSPORT_BODY, TOKEN_TRANSPORT_HEADER } from '@gymos/core';
import { schema as s, seed, type Db } from '@gymos/db';
import { hashPassword } from '@gymos/modules/identity';
import {
  resetManifestCache,
  resetRegistryCache,
  tenantManifestSchema,
} from '@gymos/modules/tenancy';
import { buildApp, type App } from '../src/app';
import { PUBLIC_PATHS } from '../src/auth/middleware';
import { SIGNATURE_PNG } from './signature-png';

const PASSWORD = randomUUID();
const LIMIT = 16 * 1024;
const JSON_TYPE = { 'content-type': 'application/json' };

const manifest = tenantManifestSchema.parse(
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '../../../infra/tenants/pilot.json'), 'utf8'),
  ),
);

let app: App;
let db: Db;
let first = '';
let second = '';

const lineOf = (calls: unknown[][]): unknown => {
  expect(calls).toHaveLength(1);
  return JSON.parse(String(calls[0]?.[0]));
};

const signIn = async (email: string): Promise<string> => {
  const res = await app.request('/v1/auth/login', {
    method: 'POST',
    headers: { ...JSON_TYPE, [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  return ((await res.json()) as { accessToken: string }).accessToken;
};

const createClient = (token: string, body: Record<string, unknown>, key: string = randomUUID()) =>
  app.request('/v1/clients', {
    method: 'POST',
    headers: { ...JSON_TYPE, authorization: `Bearer ${token}`, 'idempotency-key': key },
    body: JSON.stringify(body),
  });

beforeAll(async () => {
  resetManifestCache();
  resetRegistryCache();
  const pglite = drizzle(new PGlite(), { schema: s });
  await migrate(pglite, {
    migrationsFolder: path.resolve(import.meta.dirname, '../../../packages/db/migrations'),
  });
  db = pglite as unknown as Db;
  const coachPasswordHash = await hashPassword(PASSWORD);
  await seed(db, {
    coachPasswordHash,
    tenantManifest: manifest as unknown as Record<string, unknown>,
    tenantSlug: manifest.slug,
  });
  const roles = await db.select().from(s.memberships);
  const [user] = await db
    .insert(s.users)
    .values({ email: 'second@pilot.local', name: 'Second', passwordHash: coachPasswordHash })
    .returning();
  if (roles.length === 0 || !user) throw new Error('second coach insert failed');
  await db
    .insert(s.memberships)
    .values(roles.map(({ role, orgId, outletId }) => ({ userId: user.id, role, orgId, outletId })));
  await db.insert(s.coaches).values({ userId: user.id });
  app = buildApp({
    db,
    manifest,
    env: { JWT_ACCESS_SECRET: 'a-test-jwt-access-secret-that-is-long-enough', AI_MODE: 'fallback' },
  });
  first = await signIn('coach@pilot.local');
  second = await signIn('second@pilot.local');
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('the log of a failed query', () => {
  it('holds the request id, the code and the query text only', async () => {
    const lines = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await db.execute(sql`
      create function refuse_client() returns trigger language plpgsql as
      $$ begin raise exception 'refused %', new.name using detail = new.email; end $$
    `);
    await db.execute(
      sql`create trigger refuse before insert on clients for each row execute function refuse_client()`,
    );
    await db.execute(sql`
      create function refuse_client_session() returns trigger language plpgsql as
      $$ begin raise exception 'refused'; end $$
    `);
    const sent = { name: 'Zubaida Testwala', sex: 'F', email: 'zubaida@example.com' };
    const res = await createClient(first, sent);
    await db.execute(sql`drop trigger refuse on clients`);

    expect(res.status).toBe(500);
    expect(lineOf(lines.mock.calls)).toMatchObject({
      source: 'request',
      requestId: res.headers.get('x-request-id'),
      method: 'POST',
      route: '/v1/clients',
      status: 500,
      errors: [
        {
          name: 'DrizzleQueryError',
          query: expect.stringContaining('insert into "clients"') as string,
        },
        { code: 'P0001' },
      ],
    });
    const logged = inspect(lines.mock.calls, { depth: Infinity, showHidden: true });
    expect(logged).toContain(res.headers.get('x-request-id'));
    expect(logged).toContain('P0001');
    expect(logged).not.toContain(sent.name);
    expect(logged).not.toContain(sent.email);
  });

  it('names the route by its pattern, not by the id in the address', async () => {
    const created = await createClient(first, { name: 'Zubaida Testwala', sex: 'F' });
    const { id } = (await created.json()) as { id: string };
    const lines = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await db.execute(
      sql`create trigger refuse before update on clients for each row execute function refuse_client()`,
    );
    const res = await app.request(`/v1/clients/${id}`, {
      method: 'PATCH',
      headers: { ...JSON_TYPE, authorization: `Bearer ${first}` },
      body: JSON.stringify({ name: 'Zubaida Testwala' }),
    });
    await db.execute(sql`drop trigger refuse on clients`);

    expect(res.status).toBe(500);
    expect(lineOf(lines.mock.calls)).toMatchObject({
      method: 'PATCH',
      route: '/v1/clients/:clientId',
    });
    expect(JSON.stringify(lines.mock.calls)).not.toContain(id);
  });

  it('names the route of an endpoint registered before the sign-in check', async () => {
    const lines = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await db.execute(
      sql`create trigger refuse before insert on sessions for each row execute function refuse_client_session()`,
    );
    const res = await app.request('/v1/auth/login', {
      method: 'POST',
      headers: JSON_TYPE,
      body: JSON.stringify({ email: 'coach@pilot.local', password: PASSWORD }),
    });
    await db.execute(sql`drop trigger refuse on sessions`);

    expect(res.status).toBe(500);
    expect(lineOf(lines.mock.calls)).toMatchObject({ route: '/v1/auth/login' });
  });

  it.each([
    ['/v1/me', '/v1/me'],
    [`/v1/clients/${randomUUID()}`, '/v1/clients/:clientId'],
    ['/v1/nothing-here', '/v1/*'],
  ])('names the route when the sign-in lookup fails on %s', async (address, route) => {
    const lines = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await db.execute(sql`alter table sessions rename to sessions_gone`);
    const res = await app.request(address, { headers: { authorization: `Bearer ${first}` } });
    await db.execute(sql`alter table sessions_gone rename to sessions`);

    expect(res.status).toBe(500);
    expect(lineOf(lines.mock.calls)).toMatchObject({ method: 'GET', route, status: 500 });
  });
});

describe('the size of a request without sign-in', () => {
  const sized = (bytes: number): string => {
    const empty = JSON.stringify({ email: '' });
    return JSON.stringify({ email: 'x'.repeat(bytes - empty.length) });
  };

  it.each([...PUBLIC_PATHS].filter((route) => route.startsWith('/v1/auth/')))(
    'over 16 KB answers a 413 problem: %s',
    async (route) => {
      const res = await app.request(route, {
        method: 'POST',
        headers: JSON_TYPE,
        body: sized(LIMIT + 1),
      });
      expect(res.status).toBe(413);
      expect(res.headers.get('content-type')).toBe('application/problem+json');
      expect(await res.json()).toMatchObject({
        status: 413,
        code: 'BODY_TOO_LARGE',
        requestId: res.headers.get('x-request-id'),
      });
    },
  );

  it('is checked before a null character is looked for', async () => {
    const res = await app.request('/v1/auth/login', {
      method: 'POST',
      headers: JSON_TYPE,
      body: JSON.stringify({ email: `\u0000${'x'.repeat(LIMIT)}` }),
    });
    expect(res.status).toBe(413);
  });

  it('is decided from the stated length, before the body is read', async () => {
    const pull = vi.fn();
    const init = {
      method: 'POST',
      headers: { ...JSON_TYPE, 'content-length': String(LIMIT + 1) },
      body: new ReadableStream({ pull }, { highWaterMark: 0 }),
      duplex: 'half',
    };
    expect((await app.request('/v1/auth/login', init)).status).toBe(413);
    expect(pull).not.toHaveBeenCalled();
  });

  it('lets 16 KB through to the checks of the route', async () => {
    const res = await app.request('/v1/auth/login', {
      method: 'POST',
      headers: JSON_TYPE,
      body: sized(LIMIT),
    });
    expect(res.status).toBe(422);
  });

  it('leaves room for the longest sign-up, with every letter written as an escape', () => {
    const escaped = (length: number) => '\\u0635'.repeat(length);
    const longest = `{"name":"${escaped(120)}","email":"${escaped(320)}","phone":"${escaped(32)}","password":"${escaped(200)}","joinCode":"${escaped(16)}","timezone":"${escaped(64)}"}`;
    expect(longest.length).toBeLessThan(LIMIT / 2);
  });

  it('does not apply to a signed-in request', async () => {
    const res = await createClient(first, { name: 'Large', sex: 'F', extra: 'x'.repeat(LIMIT) });
    expect(res.status).toBe(200);
  });
});

describe('the size of a signed-in request', () => {
  const MAX_SIGNATURE = 2_000_000;
  const PNG_HEAD = 33;

  const largestSignature = () => {
    const png = Buffer.from(SIGNATURE_PNG, 'base64');
    const filler = Buffer.alloc((MAX_SIGNATURE / 4) * 3 - png.length);
    filler.writeUInt32BE(filler.length - 12);
    filler.write('teSt', 4);
    return Buffer.concat([png.subarray(0, PNG_HEAD), filler, png.subarray(PNG_HEAD)]).toString(
      'base64',
    );
  };

  it('has room for the largest signature and the longest food rules', async () => {
    const signaturePngBase64 = largestSignature();
    expect(signaturePngBase64).toHaveLength(MAX_SIGNATURE);
    const body = JSON.stringify({
      client: {
        name: '\u0635'.repeat(120),
        sex: 'F',
        heightCm: 165,
        activityLevel: 'LIGHT',
        intake: {
          signaturePngBase64,
          signedAt: new Date().toISOString(),
        },
      },
      vitals: { weightKg: 70 },
      goal: { preset: 'LOSE', rate: 'STANDARD', startWeightKg: 70, targetWeightKg: 65 },
      dietary: Array.from({ length: 50 }, () => ({
        kind: 'DISLIKE',
        code: 'x'.repeat(80),
        note: '\u0635'.repeat(500),
      })),
    });
    const res = await app.request('/v1/clients/onboard', {
      method: 'POST',
      headers: {
        ...JSON_TYPE,
        authorization: `Bearer ${first}`,
        'content-length': String(Buffer.byteLength(body)),
      },
      body,
    });
    expect(res.status).toBe(422);
    expect(await res.text()).not.toContain('signaturePngBase64');
  });

  it('is decided from the stated length, before the body is read', async () => {
    const pull = vi.fn();
    const res = await app.request('/v1/clients', {
      method: 'POST',
      headers: {
        ...JSON_TYPE,
        authorization: `Bearer ${first}`,
        'content-length': String(MAX_SIGNATURE * 1.5),
      },
      body: new ReadableStream({ pull }, { highWaterMark: 0 }),
      duplex: 'half',
    } as RequestInit);
    expect(res.status).toBe(413);
    expect(await res.json()).toMatchObject({ status: 413, code: 'BODY_TOO_LARGE' });
    expect(pull).not.toHaveBeenCalled();
  });

  it('is counted while reading when no length is stated', async () => {
    const res = await createClient(first, { name: 'x'.repeat(MAX_SIGNATURE * 1.5), sex: 'F' });
    expect(res.status).toBe(413);
  });
});

describe('the site a request comes from', () => {
  const send = (route: string, site?: string) =>
    app.request(route, {
      method: 'POST',
      headers: { ...JSON_TYPE, ...(site === undefined ? {} : { 'sec-fetch-site': site }) },
      body: '{}',
    });
  const routes = [...PUBLIC_PATHS].filter((route) => route.startsWith('/v1/auth/'));

  it.each(routes)('is checked: %s', async (route) => {
    for (const site of ['cross-site', 'same-site']) {
      const res = await send(route, site);
      expect(res.status).toBe(403);
      expect(res.headers.getSetCookie()).toEqual([]);
      expect(await res.json()).toMatchObject({ code: 'CROSS_SITE_BLOCKED' });
    }
  });

  it.each(routes)('may be the app, a typed address or a phone: %s', async (route) => {
    for (const site of ['same-origin', 'none', undefined]) {
      expect((await send(route, site)).status).not.toBe(403);
    }
  });

  it('is not asked of a read of the public settings', async () => {
    const res = await app.request('/v1/config/public', {
      headers: { 'sec-fetch-site': 'cross-site' },
    });
    expect(res.status).toBe(200);
  });
});

describe('the readiness check', () => {
  const ready = async (execute: () => Promise<unknown>) => {
    const lines = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const probe = buildApp({
      db: { execute } as unknown as Db,
      manifest,
      env: {
        JWT_ACCESS_SECRET: 'a-test-jwt-access-secret-that-is-long-enough',
        AI_MODE: 'fallback',
      },
    });
    return { res: await probe.request('/health/ready'), lines };
  };

  it('logs why the database is not ready, without its address, user or password', async () => {
    const planted = ['planted-host.example', 'planted-user', 'planted-password'];
    const [host, user, password] = planted;
    const cause = Object.assign(
      new Error(`connect ECONNREFUSED postgres://${user}:${password}@${host}:5432/app`),
      { code: 'ECONNREFUSED', address: host, hostname: host, user, password },
    );
    const { res, lines } = await ready(() =>
      Promise.reject(new DrizzleQueryError('select 1', [password], cause)),
    );
    expect(res.status).toBe(500);
    const answer = await res.text();
    expect(JSON.parse(answer)).toMatchObject({ code: 'NOT_READY' });
    expect(lineOf(lines.mock.calls)).toMatchObject({
      source: 'request',
      requestId: res.headers.get('x-request-id'),
      method: 'GET',
      route: '/health/ready',
      status: 500,
      errors: [{ name: 'DrizzleQueryError' }, { code: 'ECONNREFUSED' }],
    });
    const logged = inspect(lines.mock.calls, { depth: Infinity, showHidden: true });
    for (const value of planted) {
      expect(logged).not.toContain(value);
      expect(answer).not.toContain(value);
    }
  });

  it('logs nothing when the database answers', async () => {
    const { res, lines } = await ready(() => Promise.resolve([]));
    expect(res.status).toBe(200);
    expect(lines).not.toHaveBeenCalled();
  });
});

describe('the stored answer of a repeated save', () => {
  it('belongs to the signed-in coach who saved', async () => {
    const key = randomUUID();
    const body = { name: 'Repeated client', sex: 'F' };
    const saved = await createClient(first, body, key);
    const answer = (await saved.json()) as { id: string };

    const again = await createClient(first, body, key);
    expect(again.headers.get('x-idempotent-replay')).toBe('true');
    expect(await again.json()).toEqual(answer);

    const theirs = await createClient(second, body, key);
    expect(theirs.status).toBe(200);
    expect(theirs.headers.get('x-idempotent-replay')).toBeNull();
    expect(((await theirs.json()) as { id: string }).id).not.toBe(answer.id);

    const theirsAgain = await createClient(second, body, key);
    expect(theirsAgain.headers.get('x-idempotent-replay')).toBe('true');
    const rows = await db.select().from(s.idempotencyKeys).where(eq(s.idempotencyKeys.key, key));
    expect(new Set(rows.map((row) => row.userId)).size).toBe(2);
  });

  it('still refuses the same key with another body', async () => {
    const key = randomUUID();
    await createClient(first, { name: 'One', sex: 'F' }, key);
    expect((await createClient(first, { name: 'Two', sex: 'F' }, key)).status).toBe(409);
  });

  it('is not looked for on a route without sign-in', async () => {
    const res = await app.request('/v1/auth/login', {
      method: 'PUT',
      headers: { ...JSON_TYPE, 'idempotency-key': randomUUID() },
      body: '{}',
    });
    expect(res.status).toBe(404);
  });
});
