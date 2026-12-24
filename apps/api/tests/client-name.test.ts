import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it } from 'vitest';
import { TOKEN_TRANSPORT_BODY, TOKEN_TRANSPORT_HEADER } from '@gymos/core';
import { schema as s, seed, type Db, type SeedResult } from '@gymos/db';
import { hashPassword, resetPrincipalCache } from '@gymos/modules/identity';
import {
  resetManifestCache,
  resetRegistryCache,
  tenantManifestSchema,
} from '@gymos/modules/tenancy';
import { buildApp, type App } from '../src/app';

const PASSWORD = 'client-name-test-password';
const NAMELESS = ['?', '   ', '- . -', '🙂'];
const NAMES = ['عائشہ خان', 'محمد', '王小明', '007'];

const manifest = tenantManifestSchema.parse(
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '../../../infra/tenants/pilot.json'), 'utf8'),
  ),
);

let app: App;
let db: Db;
let seeded: SeedResult;
let token = '';

const send = (method: string, url: string, body?: unknown) =>
  app.request(url, {
    method,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

const create = (name: string) => send('POST', '/v1/clients', { name, sex: 'F' });

const onboard = (name: string) =>
  send('POST', '/v1/clients/onboard', {
    client: {
      name,
      sex: 'F',
      heightCm: 165,
      activityLevel: 1.375,
      intake: {
        signaturePngBase64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQ',
        signedAt: '2026-12-02T09:00:00.000Z',
      },
    },
    vitals: { weightKg: 70 },
    goal: { preset: 'LOSE', rate: 'STANDARD', startWeightKg: 70, targetWeightKg: 64 },
  });

const savedClient = async (name: string) => {
  const [client] = await db
    .insert(s.clients)
    .values({ outletId: seeded.outletId, name, sex: 'F' })
    .returning();
  if (!client) throw new Error('client insert failed');
  await db
    .insert(s.coachAssignments)
    .values({ coachId: seeded.coachId, clientId: client.id, outletId: seeded.outletId });
  return client.id;
};

const nameOf = async (id: string) => {
  const [row] = await db
    .select({ name: s.clients.name })
    .from(s.clients)
    .where(eq(s.clients.id, id));
  return row?.name;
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
  app = buildApp({
    db,
    manifest,
    env: { JWT_ACCESS_SECRET: 'a-test-jwt-access-secret-that-is-long-enough', AI_MODE: 'fallback' },
  });
  const res = await app.request('/v1/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY },
    body: JSON.stringify({ email: 'coach@pilot.local', password: PASSWORD }),
  });
  token = ((await res.json()) as { accessToken: string }).accessToken;
});

describe("a client's name needs a letter or a number (O558)", () => {
  it.each(NAMELESS)('create, onboard and rename refuse "%s"', async (name) => {
    const id = await savedClient('Before');
    expect((await create(name)).status).toBe(422);
    expect((await onboard(name)).status).toBe(422);
    expect((await send('PATCH', `/v1/clients/${id}`, { name })).status).toBe(422);
    expect(await nameOf(id)).toBe('Before');
  });

  it.each(NAMES)('create, onboard and rename take "%s", trimmed', async (name) => {
    const made = await create(`  ${name} `);
    expect(made.status, await made.clone().text()).toBe(200);
    expect(await nameOf(((await made.json()) as { id: string }).id)).toBe(name);
    const onboarded = await onboard(name);
    expect(onboarded.status, await onboarded.clone().text()).toBe(200);
    const id = await savedClient('Before');
    expect((await send('PATCH', `/v1/clients/${id}`, { name })).status).toBe(200);
    expect(await nameOf(id)).toBe(name);
  });

  it('still reads a client saved before the rule, and saves their other fields', async () => {
    const id = await savedClient('?');
    expect((await send('GET', `/v1/clients/${id}`)).status).toBe(200);
    expect((await send('GET', '/v1/roster')).status).toBe(200);
    const res = await send('PATCH', `/v1/clients/${id}`, { phone: '+923001234567' });
    expect(res.status, await res.clone().text()).toBe(200);
    expect(await nameOf(id)).toBe('?');
  });
});
