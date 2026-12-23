import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it, vi } from 'vitest';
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
const SIGNATURE =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

const manifest = tenantManifestSchema.parse(
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '../../../infra/tenants/pilot.json'), 'utf8'),
  ),
);

let app: App;
let db: Db;
let token = '';

beforeAll(async () => {
  resetManifestCache();
  resetRegistryCache();
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, {
    migrationsFolder: path.resolve(import.meta.dirname, '../../../packages/db/migrations'),
  });
  db = pglite as unknown as Db;
  await seed(db, {
    coachPasswordHash: await hashPassword(PASSWORD),
    tenantManifest: manifest as unknown as Record<string, unknown>,
    tenantSlug: manifest.slug,
  });
  app = buildApp({ db, manifest, env: { JWT_ACCESS_SECRET: randomUUID(), AI_MODE: 'fallback' } });
  const res = await app.request('/v1/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY },
    body: JSON.stringify({ email: 'coach@pilot.local', password: PASSWORD }),
  });
  expect(res.status).toBe(200);
  token = ((await res.json()) as { accessToken: string }).accessToken;
});

const onboard = (name: string, key: string) =>
  app.request('/v1/clients/onboard', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
      'idempotency-key': key,
    },
    body: JSON.stringify({
      client: {
        name,
        sex: 'F',
        heightCm: 165,
        activityLevel: 1.375,
        intake: { signaturePngBase64: SIGNATURE, signedAt: '2026-11-30T09:00:00.000Z' },
      },
      vitals: { weightKg: 70 },
      goal: { preset: 'LOSE', rate: 'STANDARD', startWeightKg: 70, targetWeightKg: 64 },
    }),
  });

const clientsNamed = (name: string) =>
  db.select({ id: schema.clients.id }).from(schema.clients).where(eq(schema.clients.name, name));

const signal = () => {
  let fire: () => void = () => undefined;
  const fired = new Promise<void>((resolve) => {
    fire = resolve;
  });
  return { fired, fire: () => fire() };
};

const holdNextTransaction = () => {
  const started = signal();
  const gate = signal();
  const original = db.transaction.bind(db);
  const spy = vi.spyOn(db, 'transaction').mockImplementationOnce(async (run, config) => {
    started.fire();
    await gate.fired;
    return original(run, config);
  });
  return {
    started: started.fired,
    release: () => {
      gate.fire();
      spy.mockRestore();
    },
  };
};

describe('a repeated idempotency key while the first request is still running', () => {
  it('makes one client, refuses the overlap, then replays the first answer', async () => {
    const name = 'Overlap Once';
    const key = randomUUID();
    const hold = holdNextTransaction();

    const first = onboard(name, key);
    await hold.started;
    const overlap = await onboard(name, key);
    hold.release();
    const made = await first;

    expect(made.status).toBe(200);
    expect(await clientsNamed(name)).toHaveLength(1);
    expect(overlap.status).toBe(409);
    expect(await overlap.json()).toMatchObject({ code: 'IDEMPOTENCY_IN_PROGRESS' });
    expect(Number(overlap.headers.get('retry-after'))).toBeGreaterThan(0);

    const replay = await onboard(name, key);
    expect(replay.status).toBe(200);
    expect(replay.headers.get('x-idempotent-replay')).toBe('true');
    expect(await replay.json()).toEqual(await made.json());
    expect(await clientsNamed(name)).toHaveLength(1);
  });
});
