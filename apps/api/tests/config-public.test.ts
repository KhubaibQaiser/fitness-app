import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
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
  type TenantManifest,
} from '@gymos/modules/tenancy';
import { buildApp, type App } from '../src/app';
import { problem } from '../src/schemas';

const pilot = tenantManifestSchema.parse(
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '../../../infra/tenants/pilot.json'), 'utf8'),
  ),
);
/** The file the API boots with; told apart from the registry's pilot row by its app name. */
const bootstrap: TenantManifest = {
  ...pilot,
  branding: { ...pilot.branding, appName: 'Bootstrap Coach' },
};
const north = tenantManifestSchema.parse({
  ...pilot,
  slug: 'north',
  name: 'North Gym',
  branding: { appName: 'North Coach', colors: { primary: '#0F766E', accent: '#14B8A6' } },
  nutrition: { weeklyDeltaKg: { LOSE: { STANDARD: -0.4 } } },
});
const east = tenantManifestSchema.parse({ ...pilot, slug: 'east', name: 'East Gym' });

const CURRENCIES = ['PKR', 'USD', 'EUR', 'GBP', 'AED', 'SAR'];
/** Today's 200 bodies, byte for byte (key order included). */
const pilotBody = JSON.stringify({
  appName: 'GymOS Coach',
  colors: { primary: '#1D4ED8', accent: '#2563EB' },
  radius: 'soft',
  terminology: {},
  locales: { default: 'en', enabled: ['en', 'ur'] },
  units: 'metric',
  unitPrefs: { weight: 'kg', height: 'ft_in', length: 'in' },
  defaultCountry: 'PK',
  currency: 'PKR',
  currencies: CURRENCIES,
});
const northBody = JSON.stringify({
  appName: 'North Coach',
  colors: { primary: '#0F766E', accent: '#14B8A6' },
  radius: 'soft',
  terminology: {},
  locales: { default: 'en', enabled: ['en', 'ur'] },
  units: 'metric',
  unitPrefs: { weight: 'kg', height: 'ft_in', length: 'in' },
  defaultCountry: 'PK',
  currency: 'PKR',
  currencies: CURRENCIES,
  nutrition: { weeklyDeltaKg: { LOSE: { STANDARD: -0.4 } } },
});
const bootstrapBody = pilotBody.replace('"GymOS Coach"', '"Bootstrap Coach"');

let app: App;
let db: Db;

const addTenant = async (manifest: TenantManifest) => {
  const [org] = await db.insert(schema.organizations).values({ name: manifest.name }).returning();
  if (!org) throw new Error('org insert failed');
  await upsertTenantConfig(db, { orgId: org.id, slug: manifest.slug, manifest });
  return org.id;
};

const get = (url: string, ifNoneMatch?: string) =>
  app.request(url, ifNoneMatch === undefined ? {} : { headers: { 'if-none-match': ifNoneMatch } });

const etagOf = async (url: string) => {
  const etag = (await get(url)).headers.get('etag');
  if (etag === null) throw new Error(`no ETag on ${url}`);
  return etag;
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
  await seed(db, {
    coachPasswordHash: await hashPassword('pilot-coach-test-password'),
    tenantManifest: pilot as unknown as Record<string, unknown>,
    tenantSlug: pilot.slug,
  });
  await addTenant(north);
  app = buildApp({
    db,
    manifest: bootstrap,
    env: { JWT_ACCESS_SECRET: 'a-test-jwt-access-secret-that-is-long-enough', AI_MODE: 'fallback' },
  });
});

describe('GET /v1/config/public', () => {
  it("keeps each slug's 200 body exactly as it was, with no sign-in", async () => {
    for (const [url, body] of [
      ['/v1/config/public?slug=pilot', pilotBody],
      ['/v1/config/public?slug=north', northBody],
    ] as const) {
      const res = await get(url);
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('application/json');
      expect(await res.text()).toBe(body);
    }
  });

  it('sends a strong ETag and Cache-Control: public, max-age=300 with the 200', async () => {
    const res = await get('/v1/config/public?slug=pilot');
    expect(res.status).toBe(200);
    expect(res.headers.get('etag')).toMatch(/^"[\w-]{27}"$/);
    expect(res.headers.get('cache-control')).toBe('public, max-age=300');
  });

  it('answers 304 with both headers and no body when If-None-Match matches', async () => {
    const etag = await etagOf('/v1/config/public?slug=pilot');
    const res = await get('/v1/config/public?slug=pilot', etag);
    expect(res.status).toBe(304);
    expect(res.headers.get('etag')).toBe(etag);
    expect(res.headers.get('cache-control')).toBe('public, max-age=300');
    expect(await res.text()).toBe('');
  });

  it('answers 200 with the body when If-None-Match does not match', async () => {
    const res = await get('/v1/config/public?slug=pilot', '"not-the-current-tag"');
    expect(res.status).toBe(200);
    expect(res.headers.get('etag')).toBe(await etagOf('/v1/config/public?slug=pilot'));
    expect(await res.text()).toBe(pilotBody);
  });

  it("gives each tenant its own ETag, and never a 304 for another tenant's tag", async () => {
    const pilotTag = await etagOf('/v1/config/public?slug=pilot');
    const northTag = await etagOf('/v1/config/public?slug=north');
    expect(northTag).not.toBe(pilotTag);
    const res = await get('/v1/config/public?slug=north', pilotTag);
    expect(res.status).toBe(200);
    expect(res.headers.get('etag')).toBe(northTag);
    expect(await res.text()).toBe(northBody);
  });

  it('changes the ETag when the manifest changes', async () => {
    const orgId = await addTenant(east);
    const before = await etagOf('/v1/config/public?slug=east');
    const renamed = { ...east, branding: { ...east.branding, appName: 'East Coach' } };
    await upsertTenantConfig(db, { orgId, slug: east.slug, manifest: renamed });
    const res = await get('/v1/config/public?slug=east', before);
    expect(res.status).toBe(200);
    expect(res.headers.get('etag')).not.toBe(before);
    expect(((await res.json()) as { appName: string }).appName).toBe('East Coach');
  });

  it('serves the bootstrap manifest, cached the same way, for no slug or an unknown one', async () => {
    for (const url of [
      '/v1/config/public',
      '/v1/config/public?slug=',
      '/v1/config/public?slug=nobody',
    ]) {
      const res = await get(url);
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe('public, max-age=300');
      expect(await res.text()).toBe(bootstrapBody);
    }
    const etag = await etagOf('/v1/config/public');
    expect((await get('/v1/config/public?slug=nobody', etag)).status).toBe(304);
  });

  it('answers a repeated slug with the API-wide 422 problem, not a guess at one of them', async () => {
    const res = await get('/v1/config/public?slug=pilot&slug=north');
    expect(res.status).toBe(422);
    expect(res.headers.get('content-type')).toBe('application/problem+json');
    expect(res.headers.get('etag')).toBeNull();
    const body = problem.parse(await res.json());
    expect(body).toMatchObject({
      type: 'https://gymos.app/problems/validation-failed',
      title: 'Request validation failed',
      status: 422,
      code: 'VALIDATION_FAILED',
    });
    expect(body.detail).toContain('slug');
    expect(body.requestId).toBe(res.headers.get('x-request-id'));
  });

  it('is in the OpenAPI document', () => {
    const doc = app.getOpenAPI31Document({ openapi: '3.1.0', info: { title: 't', version: '1' } });
    expect(doc.paths?.['/v1/config/public']?.get?.operationId).toBe('getPublicConfig');
  });
});
