import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { count, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { TOKEN_TRANSPORT_BODY, TOKEN_TRANSPORT_HEADER } from '@gymos/core';
import { schema as s, seed, type Db, type SeedResult } from '@gymos/db';
import { hashPassword, resetPrincipalCache } from '@gymos/modules/identity';
import {
  resetManifestCache,
  resetRegistryCache,
  tenantManifestSchema,
} from '@gymos/modules/tenancy';
import { buildApp, type App } from '../src/app';
import { SIGNATURE_PNG } from './signature-png';

const PASSWORD = 'date-limits-test-password';
const NOW = '2026-12-24T20:30:00.000Z';
const TODAY_AT_OUTLET = '2026-12-25';
const TOMORROW_AT_OUTLET = '2026-12-26';

const manifest = tenantManifestSchema.parse(
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '../../../infra/tenants/pilot.json'), 'utf8'),
  ),
);

let app: App;
let db: Db;
let seeded: SeedResult;
let token = '';

const send = (method: string, url: string, body: unknown) =>
  app.request(url, {
    method,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

const expectRefused = async (res: Response, pointer: string) => {
  expect(res.status, await res.clone().text()).toBe(422);
  expect(await res.json()).toMatchObject({ code: 'VALIDATION_FAILED', errors: [{ pointer }] });
};

const addClient = async (dob: string | null = null) => {
  const [client] = await db
    .insert(s.clients)
    .values({
      outletId: seeded.outletId,
      name: 'Dates client',
      sex: 'F',
      dob,
      heightCm: 165,
      activityLevel: 1.55,
    })
    .returning();
  if (!client) throw new Error('client insert failed');
  await db.insert(s.coachAssignments).values({
    coachId: seeded.coachId,
    clientId: client.id,
    outletId: seeded.outletId,
  });
  return client.id;
};

const inZone = async (timezone: string, run: () => Promise<void>) => {
  const setZone = (zone: string) =>
    db.update(s.outlets).set({ timezone: zone }).where(eq(s.outlets.id, seeded.outletId));
  await setZone(timezone);
  try {
    await run();
  } finally {
    await setZone('Asia/Karachi');
  }
};

const goal = { preset: 'LOSE', rate: 'STANDARD', startWeightKg: 70, targetWeightKg: 65 };
const onboard = (over: { dob?: string; targetDate?: string; signedAt?: string }) => ({
  client: {
    name: 'Onboarded',
    sex: 'F',
    heightCm: 165,
    activityLevel: 1.55,
    intake: { signaturePngBase64: SIGNATURE_PNG, signedAt: over.signedAt ?? NOW },
    ...(over.dob === undefined ? {} : { dob: over.dob }),
  },
  vitals: { weightKg: 70 },
  goal: { ...goal, ...(over.targetDate === undefined ? {} : { targetDate: over.targetDate }) },
});

beforeAll(async () => {
  vi.useFakeTimers({ now: new Date(NOW), toFake: ['Date'] });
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
  await db
    .update(s.outlets)
    .set({ timezone: 'Asia/Karachi' })
    .where(eq(s.outlets.id, seeded.outletId));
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

afterAll(() => {
  vi.useRealTimers();
});

describe('a date of birth', () => {
  it.each([TOMORROW_AT_OUTLET, '2060-01-01', '1906-12-24'])('is refused: %s', async (dob) => {
    const before = await db.select({ n: count() }).from(s.clients);
    await expectRefused(
      await send('POST', '/v1/clients', { name: 'Dates', sex: 'F', dob }),
      '#/dob',
    );
    await expectRefused(
      await send('POST', '/v1/clients/onboard', onboard({ dob })),
      '#/client/dob',
    );
    expect(await db.select({ n: count() }).from(s.clients)).toEqual(before);
    await expectRefused(await send('PATCH', `/v1/clients/${await addClient()}`, { dob }), '#/dob');
  });

  it.each([TODAY_AT_OUTLET, '1906-12-25', '1990-02-28'])('is stored: %s', async (dob) => {
    expect((await send('POST', '/v1/clients', { name: 'Dates', sex: 'F', dob })).status).toBe(200);
    expect((await send('PATCH', `/v1/clients/${await addClient()}`, { dob })).status).toBe(200);
  });

  it.each([
    ['a day under 16', '2010-12-26', 403],
    ['16 today', '2010-12-24', 200],
    ['stored before the limit, in the future', '2060-01-01', 403],
  ])('stops plan making under 16: %s', async (_label, dob, status) => {
    const clientId = await addClient(dob);
    await db.insert(s.clientGoals).values({
      clientId,
      outletId: seeded.outletId,
      preset: 'MAINTAIN',
      rate: 'STANDARD',
      startDate: '2026-12-01',
      startWeightKg: 60,
      expectedWeeklyDeltaKg: 0,
      initialTargets: { kcal: 2000, proteinG: 110, fatG: 65, carbsG: 245, fiberG: 28 },
      tdeeEstimate: 2000,
      targetKcal: 2000,
      checkinWeekday: 1,
      status: 'ACTIVE',
    });
    const res = await send('POST', `/v1/clients/${clientId}/meal-plans/generate`, {});
    expect(res.status, await res.clone().text()).toBe(status);
    if (status === 403) expect(await res.json()).toMatchObject({ detail: 'UNDER_16' });
  });
});

describe('a target date', () => {
  it.each([TODAY_AT_OUTLET, '2020-01-01', '2031-12-26'])('is refused: %s', async (targetDate) => {
    const clientId = await addClient();
    await expectRefused(
      await send('POST', `/v1/clients/${clientId}/goals`, { ...goal, targetDate }),
      '#/targetDate',
    );
    await expectRefused(
      await send('POST', '/v1/clients/onboard', onboard({ targetDate })),
      '#/goal/targetDate',
    );
  });

  it.each([TOMORROW_AT_OUTLET, '2031-12-25'])('is stored: %s', async (targetDate) => {
    const clientId = await addClient();
    const res = await send('POST', `/v1/clients/${clientId}/goals`, { ...goal, targetDate });
    expect(res.status).toBe(200);
  });
});

describe('the time of a measurement', () => {
  it('is refused more than 10 years ago', async () => {
    const clientId = await addClient();
    await expectRefused(
      await send('POST', `/v1/clients/${clientId}/vitals`, {
        weightKg: 70,
        recordedAt: '2016-12-24T20:29:00Z',
      }),
      '#/recordedAt',
    );
  });

  it.each(['2026-12-24T20:36:00Z', '2016-12-24T20:29:00Z'])(
    'is refused in a check-in: %s',
    async (recordedAt) => {
      const clientId = await addClient();
      await expectRefused(
        await send('POST', `/v1/clients/${clientId}/check-ins`, {
          vitals: { weightKg: 70, recordedAt },
          adherenceRating: 4,
        }),
        '#/vitals/recordedAt',
      );
    },
  );

  it.each(['2026-12-25T01:34:00+05:00', '2016-12-24T20:31:00Z'])(
    'is stored: %s',
    async (recordedAt) => {
      const clientId = await addClient();
      const res = await send('POST', `/v1/clients/${clientId}/vitals`, {
        weightKg: 70,
        recordedAt,
      });
      expect(res.status).toBe(200);
    },
  );
});

describe('the day of a measurement', () => {
  const save = (clientId: string, body: Record<string, unknown>) =>
    send('POST', `/v1/clients/${clientId}/vitals`, { weightKg: 70, ...body });

  const stored = async (clientId: string) => {
    const res = await app.request(`/v1/clients/${clientId}/vitals`, {
      headers: { authorization: `Bearer ${token}` },
    });
    return ((await res.json()) as { items: { recordedOn: string; recordedAt: string }[] }).items;
  };

  it.each([
    ['Pacific/Auckland', '2026-12-08T23:00:00.000Z'],
    ['Pacific/Kiritimati', '2026-12-08T22:00:00.000Z'],
    ['Pacific/Pago_Pago', '2026-12-09T23:00:00.000Z'],
    ['Asia/Karachi', '2026-12-09T07:00:00.000Z'],
  ])('comes back as it was sent, at noon in %s', async (timezone, recordedAt) => {
    await inZone(timezone, async () => {
      const clientId = await addClient();
      const res = await save(clientId, { recordedOn: '2026-12-09' });
      expect(res.status, await res.clone().text()).toBe(200);
      expect(await stored(clientId)).toMatchObject([{ recordedOn: '2026-12-09', recordedAt }]);
    });
  });

  it('is the current time when it is today at the outlet', async () => {
    const clientId = await addClient();
    expect((await save(clientId, { recordedOn: TODAY_AT_OUTLET })).status).toBe(200);
    expect(await stored(clientId)).toMatchObject([
      { recordedOn: TODAY_AT_OUTLET, recordedAt: NOW },
    ]);
  });

  it.each([TOMORROW_AT_OUTLET, '2016-12-24', '2026-02-30', 'yesterday'])(
    'is refused: %s',
    async (recordedOn) => {
      const clientId = await addClient();
      await expectRefused(await save(clientId, { recordedOn }), '#/recordedOn');
      expect(await stored(clientId)).toEqual([]);
    },
  );

  it('is refused next to a time', async () => {
    const clientId = await addClient();
    await expectRefused(
      await save(clientId, { recordedOn: '2026-12-09', recordedAt: '2026-12-09T08:00:00Z' }),
      '#/recordedOn',
    );
    expect(await stored(clientId)).toEqual([]);
  });

  it('is not a reading on its own', async () => {
    const clientId = await addClient();
    await expectRefused(
      await send('POST', `/v1/clients/${clientId}/vitals`, { recordedOn: '2026-12-09' }),
      '#',
    );
    expect(await stored(clientId)).toEqual([]);
  });
});

describe('the time of a signature', () => {
  const sign = (clientId: string, signedAt: string) =>
    send('POST', `/v1/clients/${clientId}/signature`, {
      signaturePngBase64: SIGNATURE_PNG,
      signedAt,
    });

  it.each(['yesterday', '2026-12-24', '2026-12-25T20:31:00Z', '2025-12-24T20:29:00Z'])(
    'is refused: %s',
    async (signedAt) => {
      await expectRefused(await sign(await addClient(), signedAt), '#/signedAt');
      await expectRefused(
        await send('POST', '/v1/clients/onboard', onboard({ signedAt })),
        '#/client/intake/signedAt',
      );
    },
  );

  it.each(['2026-12-25T20:29:00Z', '2025-12-24T20:31:00Z', NOW])(
    'is stored: %s',
    async (signedAt) => {
      expect((await sign(await addClient(), signedAt)).status).toBe(200);
    },
  );
});

describe('a half-typed intake draft', () => {
  it('still saves', async () => {
    const res = await send('POST', '/v1/intake-drafts', {
      step: 1,
      data: { client: { name: 'S', dob: '2060-0' }, goal: { targetDate: '2020' } },
    });
    expect(res.status, await res.clone().text()).toBe(201);
  });
});
