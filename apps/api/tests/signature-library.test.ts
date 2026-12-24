import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { TOKEN_TRANSPORT_BODY, TOKEN_TRANSPORT_HEADER, type ClientIntake } from '@gymos/core';
import { schema as s, seed, type Db, type SeedResult } from '@gymos/db';
import { hashPassword, resetPrincipalCache } from '@gymos/modules/identity';
import {
  resetManifestCache,
  resetRegistryCache,
  tenantManifestSchema,
} from '@gymos/modules/tenancy';
import { buildApp, type App } from '../src/app';
import { SIGNATURE_PNG } from './signature-png';

vi.mock('sharp', () => {
  throw new Error('Could not load the "sharp" module');
});

const PASSWORD = 'signature-library-test-password';
const SIGNED = { signaturePngBase64: SIGNATURE_PNG, signedAt: new Date().toISOString() };
const manifest = tenantManifestSchema.parse(
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '../../../infra/tenants/pilot.json'), 'utf8'),
  ),
);

let app: App;
let db: Db;
let seeded: SeedResult;
let token = '';
const log = vi.spyOn(console, 'error');

const send = (method: string, url: string, body?: unknown) =>
  app.request(url, {
    method,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

const addClient = async (intake: ClientIntake | null) => {
  const { coachId, outletId } = seeded;
  const [client] = await db
    .insert(s.clients)
    .values({ outletId, name: 'Library client', sex: 'F', intake })
    .returning();
  if (!client) throw new Error('client insert failed');
  await db.insert(s.coachAssignments).values({ coachId, clientId: client.id, outletId });
  return client.id;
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

beforeEach(() => {
  log.mockReset().mockImplementation(() => undefined);
});
afterEach(() => {
  expect(log).toHaveBeenCalledTimes(1);
});

it('answers 500, not 422, to a good signature when the image library does not load', async () => {
  const clientId = await addClient(null);
  const res = await send('POST', `/v1/clients/${clientId}/signature`, SIGNED);
  expect(res.status).toBe(500);
  expect(await res.json()).toMatchObject({ code: 'INTERNAL' });
  const [row] = await db.select().from(s.clients).where(eq(s.clients.id, clientId));
  expect(row?.intake).toBeNull();
});

it('does not call a stored signature unreadable when the image library does not load', async () => {
  const res = await send('GET', `/v1/clients/${await addClient(SIGNED)}/credentials.pdf`);
  expect(res.status).toBe(500);
  expect(await res.json()).toMatchObject({ code: 'INTERNAL' });
});
