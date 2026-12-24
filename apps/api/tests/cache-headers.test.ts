import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it } from 'vitest';
import { TOKEN_TRANSPORT_BODY, TOKEN_TRANSPORT_HEADER } from '@gymos/core';
import { schema, seed, type Db } from '@gymos/db';
import { hashPassword } from '@gymos/modules/identity';
import {
  resetManifestCache,
  resetRegistryCache,
  tenantManifestSchema,
} from '@gymos/modules/tenancy';
import { buildApp, type App } from '../src/app';

const PASSWORD = randomUUID();
const manifest = tenantManifestSchema.parse(
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '../../../infra/tenants/pilot.json'), 'utf8'),
  ),
);

let app: App;
let authorization = '';

const signIn = () =>
  app.request('/v1/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY },
    body: JSON.stringify({ email: 'coach@pilot.local', password: PASSWORD }),
  });

beforeAll(async () => {
  resetManifestCache();
  resetRegistryCache();
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, {
    migrationsFolder: path.resolve(import.meta.dirname, '../../../packages/db/migrations'),
  });
  const db = pglite as unknown as Db;
  await seed(db, {
    coachPasswordHash: await hashPassword(PASSWORD),
    tenantManifest: manifest as unknown as Record<string, unknown>,
    tenantSlug: manifest.slug,
  });
  app = buildApp({
    db,
    manifest,
    env: { JWT_ACCESS_SECRET: 'a-test-jwt-access-secret-that-is-long-enough', AI_MODE: 'fallback' },
  });
  const { accessToken } = (await (await signIn()).json()) as { accessToken: string };
  authorization = `Bearer ${accessToken}`;
});

describe('Cache-Control on /v1 (ADR-0029 T1)', () => {
  it.each([
    ['/v1/clients', 200],
    ['/v1/me', 200],
    [`/v1/clients/${randomUUID()}`, 404],
    ['/v1/nothing-here', 404],
  ])('%s answers %i with private, no-store', async (address, status) => {
    const res = await app.request(address, { headers: { authorization } });
    expect(res.status).toBe(status);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
  });

  it('a sign-in and a request without one answer with private, no-store', async () => {
    const signedIn = await signIn();
    expect(signedIn.status).toBe(200);
    expect(signedIn.headers.get('cache-control')).toBe('private, no-store');
    const refused = await app.request('/v1/me');
    expect(refused.status).toBe(401);
    expect(refused.headers.get('cache-control')).toBe('private, no-store');
  });

  it.each([
    ['/v1/config/public', 'public, max-age=300'],
    ['/v1/pulse', 'private, no-cache'],
  ])('%s keeps its own rule', async (address, rule) => {
    const res = await app.request(address, { headers: { authorization } });
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe(rule);
  });
});
