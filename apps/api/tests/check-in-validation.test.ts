import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { and, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema as s, seed, type Db, type SeedResult } from '@gymos/db';
import { hashPassword, resetPrincipalCache } from '@gymos/modules/identity';
import {
  resetManifestCache,
  resetRegistryCache,
  tenantManifestSchema,
} from '@gymos/modules/tenancy';
import { buildApp, type App } from '../src/app';

const JWT_SECRET = 'a-test-jwt-access-secret-that-is-long-enough';
const PASSWORD = 'check-in-validation-password';
const REQUIRED_TITLE = "Enter today's weight and the week's adherence";

const manifest = tenantManifestSchema.parse(
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '../../../infra/tenants/pilot.json'), 'utf8'),
  ),
);

let app: App;
let db: Db;
let seeded: SeedResult;
let token = '';
let completedId = '';

const send = (method: 'POST' | 'PATCH', url: string, body?: unknown) =>
  app.request(url, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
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
  seeded = await seed(db, {
    coachPasswordHash: await hashPassword(PASSWORD),
    tenantManifest: manifest as unknown as Record<string, unknown>,
    tenantSlug: manifest.slug,
  });
  const [completed] = await db
    .select({ id: s.checkIns.id })
    .from(s.checkIns)
    .where(and(eq(s.checkIns.clientId, seeded.demoClientId), eq(s.checkIns.status, 'COMPLETED')))
    .limit(1);
  if (!completed) throw new Error('seed missing a completed check-in');
  completedId = completed.id;

  app = buildApp({ db, manifest, env: { JWT_ACCESS_SECRET: JWT_SECRET, AI_MODE: 'fallback' } });
  const res = await app.request('/v1/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'coach@pilot.local', password: PASSWORD }),
  });
  expect(res.status).toBe(200);
  token = ((await res.json()) as { accessToken: string }).accessToken;
});

/** Each body leaves out weight, adherence or both (rulings O9); `field` is what the detail names. */
const MISSING: { name: string; body: unknown; fields: string[] }[] = [
  { name: 'no vitals', body: { adherenceRating: 4 }, fields: ['vitals'] },
  {
    name: 'vitals without a weight',
    body: { vitals: { waistCm: 90 }, adherenceRating: 4 },
    fields: ['vitals.weightKg'],
  },
  {
    name: 'a null weight',
    body: { vitals: { weightKg: null }, adherenceRating: 4 },
    fields: ['vitals.weightKg'],
  },
  { name: 'no adherence', body: { vitals: { weightKg: 84 } }, fields: ['adherenceRating'] },
  {
    name: 'neither',
    body: { coachNotes: 'Notes only' },
    fields: ['vitals', 'adherenceRating'],
  },
  { name: 'an empty object', body: {}, fields: ['vitals', 'adherenceRating'] },
  { name: 'no body at all', body: undefined, fields: ['vitals', 'adherenceRating'] },
];

const routes = () =>
  [
    ['POST', `/v1/clients/${seeded.demoClientId}/check-ins`],
    ['PATCH', `/v1/check-ins/${completedId}`],
  ] as const;

describe('check-in inputs are required (rulings O9, F7.8)', () => {
  for (const { name, body, fields } of MISSING) {
    it(`answers 422 with the sentence title on create and update: ${name}`, async () => {
      for (const [method, url] of routes()) {
        const res = await send(method, url, body);
        expect(res.status, `${method} ${name}`).toBe(422);
        const problem = (await res.json()) as { code: string; title: string; detail: string };
        expect(problem.code, `${method} ${name}`).toBe('VALIDATION_FAILED');
        expect(problem.title, `${method} ${name}`).toBe(REQUIRED_TITLE);
        for (const field of fields) {
          expect(problem.detail, `${method} ${name}`).toContain(`${field}:`);
        }
      }
    });
  }

  it('keeps the general title for a value that is there but invalid', async () => {
    for (const [method, url] of routes()) {
      const res = await send(method, url, { vitals: { weightKg: 84 }, adherenceRating: 7 });
      expect(res.status, method).toBe(422);
      const problem = (await res.json()) as { title: string; detail: string };
      expect(problem.title, method).toBe('Request validation failed');
      expect(problem.detail, method).toContain('adherenceRating:');
    }
  });

  it('keeps the general title for a bad path id', async () => {
    const res = await send('PATCH', '/v1/check-ins/not-a-uuid', {
      vitals: { weightKg: 84 },
      adherenceRating: 4,
    });
    expect(res.status).toBe(422);
    expect(((await res.json()) as { title: string }).title).toBe('Request validation failed');
  });

  it('accepts weight and adherence on update', async () => {
    const res = await send('PATCH', `/v1/check-ins/${completedId}`, {
      vitals: { weightKg: 84.2 },
      adherenceRating: 4,
    });
    expect(res.status).toBe(200);
  });
});
