import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { count, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { TOKEN_TRANSPORT_BODY, TOKEN_TRANSPORT_HEADER } from '@gymos/core';
import { schema as s, seed, type Db, type SeedResult } from '@gymos/db';
import { hashPassword, resetPrincipalCache } from '@gymos/modules/identity';
import {
  resetManifestCache,
  resetRegistryCache,
  tenantManifestSchema,
} from '@gymos/modules/tenancy';
import { buildApp, type App } from '../src/app';

const PASSWORD = 'time-limits-test-password';

const manifest = tenantManifestSchema.parse(
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '../../../infra/tenants/pilot.json'), 'utf8'),
  ),
);

let app: App;
let db: Db;
let seeded: SeedResult;
let token = '';

const send = (method: string, url: string, body: unknown, headers: Record<string, string> = {}) =>
  app.request(url, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
      ...headers,
    },
    body: JSON.stringify(body),
  });

const stopWrites = async (table: string, code: string) => {
  await db.execute(
    sql.raw(`CREATE FUNCTION stop_write() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'stopped' USING ERRCODE = '${code}'; END $$`),
  );
  await db.execute(
    sql.raw(`CREATE TRIGGER stop_write BEFORE INSERT ON "${table}" EXECUTE FUNCTION stop_write()`),
  );
};

const totals = async () => ({
  clients: await db.select({ n: count() }).from(s.clients),
  assignments: await db.select({ n: count() }).from(s.coachAssignments),
  plans: await db.select({ n: count() }).from(s.mealPlans),
  items: await db.select({ n: count() }).from(s.mealPlanItems),
});

beforeAll(async () => {
  resetManifestCache();
  resetRegistryCache();
  resetPrincipalCache();
  const pglite = drizzle(new PGlite(), { schema: s });
  await migrate(pglite, {
    migrationsFolder: path.resolve(import.meta.dirname, '../../../packages/db/migrations'),
  });
  db = pglite as unknown as Db;
  seeded = await seed(db, { coachPasswordHash: await hashPassword(PASSWORD) });
  app = buildApp({
    db,
    manifest,
    env: {
      JWT_ACCESS_SECRET: 'a-test-jwt-access-secret-that-is-long-enough',
      AI_MODE: 'fallback',
    },
  });
  const res = await app.request('/v1/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY },
    body: JSON.stringify({ email: 'coach@pilot.local', password: PASSWORD }),
  });
  token = ((await res.json()) as { accessToken: string }).accessToken;
});

afterEach(async () => {
  vi.restoreAllMocks();
  await db.execute(sql.raw('DROP FUNCTION IF EXISTS stop_write CASCADE'));
});

describe('a statement the database stopped', () => {
  it.each([
    ['ran too long', '57014'],
    ['waited too long for a lock', '55P03'],
  ])('answers 503, saves nothing by half and can be sent again: %s', async (_label, code) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const before = await totals();
    const key = { 'idempotency-key': crypto.randomUUID() };
    const body = { name: 'Stopped client', sex: 'F' };

    await stopWrites('coach_assignments', code);
    const res = await send('POST', '/v1/clients', body, key);
    expect(res.status).toBe(503);
    expect(res.headers.get('content-type')).toBe('application/problem+json');
    expect(await res.json()).toMatchObject({
      code: 'DATABASE_TIMEOUT',
      title: 'This took too long. Try again',
    });
    expect(log).toHaveBeenCalledOnce();
    expect(JSON.parse(String(log.mock.calls[0]?.[0]))).toMatchObject({
      event: 'api_error',
      route: '/v1/clients',
      status: 503,
      errors: expect.arrayContaining([expect.objectContaining({ code })]) as unknown,
    });
    expect(await totals()).toEqual(before);

    await db.execute(sql.raw('DROP FUNCTION stop_write CASCADE'));
    expect((await send('POST', '/v1/clients', body, key)).status).toBe(200);
  });

  it('leaves no plan behind when it stops the making of one', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const before = await totals();
    await stopWrites('meal_plan_items', '57014');
    const url = `/v1/clients/${seeded.demoClientId}/meal-plans/generate`;
    expect((await send('POST', url, {})).status).toBe(503);
    expect(await totals()).toEqual(before);
  });

  it('is told apart from any other database error', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await stopWrites('coach_assignments', '23514');
    const res = await send('POST', '/v1/clients', { name: 'Other error', sex: 'F' });
    expect(res.status).toBe(500);
  });
});
