import { readFileSync } from 'node:fs';
import path from 'node:path';
import { inspect } from 'node:util';
import { crc32, deflateSync } from 'node:zlib';
import { PGlite } from '@electric-sql/pglite';
import { and, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import sharp from 'sharp';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import {
  INTAKE_CONSENT_TEXT,
  TOKEN_TRANSPORT_BODY,
  TOKEN_TRANSPORT_HEADER,
  type ClientIntake,
} from '@gymos/core';
import type * as Rbac from '@gymos/core/rbac';
import { schema as s, seed, type Db, type SeedResult } from '@gymos/db';
import { getIntakeForm } from '@gymos/modules/coaching';
import { hashPassword, resetPrincipalCache } from '@gymos/modules/identity';
import {
  resetManifestCache,
  resetRegistryCache,
  tenantManifestSchema,
} from '@gymos/modules/tenancy';
import { buildApp, type App } from '../src/app';
import { clientSignature, problem } from '../src/schemas';
import { SIGNATURE_PNG as SIGNATURE } from './signature-png';

/** Actions `can` refuses whatever the role, so a test can take away one grant. */
const denied = vi.hoisted(() => new Set<string>());
vi.mock('@gymos/core/rbac', async (importOriginal) => {
  const actual = await importOriginal<typeof Rbac>();
  return {
    ...actual,
    can: (...args: Parameters<typeof actual.can>) => !denied.has(args[1]) && actual.can(...args),
  };
});

const JWT_SECRET = 'a-test-jwt-access-secret-that-is-long-enough';
const PASSWORD = 'collect-signature-test-password';
const SIGNED = { signaturePngBase64: SIGNATURE, signedAt: new Date().toISOString() };

const manifest = tenantManifestSchema.parse(
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '../../../infra/tenants/pilot.json'), 'utf8'),
  ),
);

let app: App;
let db: Db;
let seeded: SeedResult;
/** The seeded coach: COACH and org-wide ORG_ADMIN, with a coach profile. */
let tokenCoach = '';
/** A COACH-only coach in the same outlet, with a client of their own. */
let tokenOtherCoach = '';
let otherCoachId = '';
/** The org-wide admin and coach of another organization. */
let tokenOtherOrg = '';
let otherOrgClientId = '';
/** An org admin of the pilot org with no coach profile. */
let tokenAdmin = '';

const addUser = async (
  email: string,
  memberships: { role: 'COACH' | 'ORG_ADMIN'; orgId: string; outletId?: string }[],
) => {
  const [user] = await db
    .insert(s.users)
    .values({ email, name: email, locale: 'en', passwordHash: await hashPassword(PASSWORD) })
    .returning();
  if (!user) throw new Error('user insert failed');
  await db.insert(s.memberships).values(memberships.map((m) => ({ userId: user.id, ...m })));
  return user.id;
};

const addCoach = async (userId: string) => {
  const [coach] = await db.insert(s.coaches).values({ userId }).returning();
  if (!coach) throw new Error('coach insert failed');
  return coach.id;
};

/** A client assigned to `coachId`, with `intake` stored as it is. */
const addClient = async (
  coachId = seeded.coachId,
  intake: ClientIntake | null = null,
  outletId = seeded.outletId,
) => {
  const [client] = await db
    .insert(s.clients)
    .values({ outletId, name: 'Signature client', sex: 'F', intake })
    .returning();
  if (!client) throw new Error('client insert failed');
  await db.insert(s.coachAssignments).values({ coachId, clientId: client.id, outletId });
  return client.id;
};

const intakeOf = async (clientId: string) => {
  const [row] = await db
    .select({ intake: s.clients.intake })
    .from(s.clients)
    .where(eq(s.clients.id, clientId));
  if (!row) throw new Error('client missing');
  return row.intake;
};

const login = async (email: string) => {
  const res = await app.request('/v1/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  expect(res.status).toBe(200);
  return ((await res.json()) as { accessToken: string }).accessToken;
};

const post = (token: string, url: string, body: unknown) =>
  app.request(url, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

const sign = (token: string, clientId: string, body: unknown = SIGNED) =>
  post(token, `/v1/clients/${clientId}/signature`, body);

/** A problem body without its per-request id, to compare two answers. */
const problemOf = async (res: Response) => {
  const { requestId: _requestId, ...rest } = problem.parse(await res.json());
  return rest;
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

  const { orgId, outletId } = seeded;
  otherCoachId = await addCoach(
    await addUser('coach-b@pilot.local', [{ role: 'COACH', orgId, outletId }]),
  );
  await addUser('admin@pilot.local', [{ role: 'ORG_ADMIN', orgId }]);

  const [otherOrg] = await db.insert(s.organizations).values({ name: 'Other Chain' }).returning();
  if (!otherOrg) throw new Error('org insert failed');
  const [otherOutlet] = await db
    .insert(s.outlets)
    .values({ orgId: otherOrg.id, name: 'Other Branch', timezone: 'Asia/Karachi' })
    .returning();
  if (!otherOutlet) throw new Error('outlet insert failed');
  const otherOrgCoachId = await addCoach(
    await addUser('admin@other.local', [
      { role: 'COACH', orgId: otherOrg.id, outletId: otherOutlet.id },
      { role: 'ORG_ADMIN', orgId: otherOrg.id },
    ]),
  );
  otherOrgClientId = await addClient(otherOrgCoachId, null, otherOutlet.id);

  app = buildApp({ db, manifest, env: { JWT_ACCESS_SECRET: JWT_SECRET, AI_MODE: 'fallback' } });
  tokenCoach = await login('coach@pilot.local');
  tokenOtherCoach = await login('coach-b@pilot.local');
  tokenOtherOrg = await login('admin@other.local');
  tokenAdmin = await login('admin@pilot.local');
});

describe('POST /v1/clients/{clientId}/signature', () => {
  it('answers 200 with exactly the documented shape, and signs only that client', async () => {
    const clientId = await addClient();
    const bystander = await addClient();
    const res = await sign(tokenCoach, clientId);
    expect(res.status, await res.clone().text()).toBe(200);
    const body = (await res.json()) as unknown;
    // parse() drops keys the schema doesn't document, so equality also rules out extra fields.
    expect(clientSignature.parse(body)).toEqual(body);
    expect(body).toEqual({ clientId, signedAt: SIGNED.signedAt });
    expect(await intakeOf(bystander)).toBeNull();
  });

  it('stores the intake exactly as onboarding does, and audits it without the image', async () => {
    const onboarded = await post(tokenCoach, '/v1/clients/onboard', {
      client: {
        name: 'Onboarded',
        sex: 'F',
        heightCm: 165,
        activityLevel: 1.375,
        intake: { ...SIGNED, heightDisplayUnit: 'ft_in' },
      },
      vitals: { weightKg: 70 },
      goal: { preset: 'LOSE', rate: 'STANDARD', startWeightKg: 70, targetWeightKg: 64 },
      dietary: [{ type: 'ALLERGY_SEVERE', code: 'allergen:peanut' }],
    });
    expect(onboarded.status, await onboarded.clone().text()).toBe(200);
    const { client } = (await onboarded.json()) as { client: { id: string } };

    const clientId = await addClient();
    expect(
      (await sign(tokenCoach, clientId, { ...SIGNED, heightDisplayUnit: 'ft_in' })).status,
    ).toBe(200);
    const { details: signedDetails, ...signedLater } = (await intakeOf(clientId)) ?? {};
    const { details, ...signedAtOnboarding } = (await intakeOf(client.id)) ?? {};
    expect(signedLater).toEqual(signedAtOnboarding);
    expect(signedLater.consentText).toBe(INTAKE_CONSENT_TEXT);
    expect(signedDetails?.name).toBe('Signature client');
    expect(details).toMatchObject({
      name: 'Onboarded',
      weightKg: 70,
      goal: { preset: 'LOSE', targetWeightKg: 64 },
      restrictions: [{ type: 'ALLERGY_SEVERE', code: 'allergen:peanut' }],
    });

    const audit = await db
      .select({ actorRole: s.auditLog.actorRole, after: s.auditLog.after })
      .from(s.auditLog)
      .where(and(eq(s.auditLog.action, 'client.sign'), eq(s.auditLog.resourceId, clientId)));
    expect(audit).toEqual([{ actorRole: 'COACH', after: { signedAt: SIGNED.signedAt } }]);
  });

  it('keeps the other intake fields', async () => {
    const clientId = await addClient(seeded.coachId, { heightDisplayUnit: 'ft_in' });
    expect((await sign(tokenCoach, clientId)).status).toBe(200);
    expect(await intakeOf(clientId)).toMatchObject({ heightDisplayUnit: 'ft_in', ...SIGNED });
  });

  it('signs an intake that has a date but no image, as the hub counts it unsigned', async () => {
    const clientId = await addClient(seeded.coachId, { signedAt: '2026-08-06T09:00:00.000Z' });
    expect((await sign(tokenCoach, clientId)).status).toBe(200);
    expect(await intakeOf(clientId)).toMatchObject(SIGNED);
  });

  it('answers 409 for a signed client and keeps its signature', async () => {
    const original = {
      signaturePngBase64: `${SIGNATURE}AAAA`,
      signedAt: '2026-08-06T09:00:00.000Z',
      heightDisplayUnit: 'cm' as const,
    };
    const clientId = await addClient(seeded.coachId, original);
    const res = await sign(tokenCoach, clientId);
    expect(res.status).toBe(409);
    expect(await problemOf(res)).toMatchObject({ status: 409, code: 'ALREADY_SIGNED' });
    expect(await intakeOf(clientId)).toEqual(original);
  });

  it.each([
    ['no image', { signedAt: SIGNED.signedAt }],
    ['no date', { signaturePngBase64: SIGNATURE }],
    ['an image under 40 characters', { ...SIGNED, signaturePngBase64: 'a'.repeat(39) }],
    [
      'an image over 2,000,000 characters',
      { ...SIGNED, signaturePngBase64: 'a'.repeat(2_000_001) },
    ],
    ['an empty date', { ...SIGNED, signedAt: '' }],
    ['a date over 64 characters', { ...SIGNED, signedAt: 'a'.repeat(65) }],
    ['an unknown height unit', { ...SIGNED, heightDisplayUnit: 'in' }],
  ])('answers 422 for %s, and stores nothing', async (_label, body) => {
    const clientId = await addClient();
    const res = await sign(tokenCoach, clientId, body);
    expect(res.status).toBe(422);
    expect(await problemOf(res)).toMatchObject({ code: 'VALIDATION_FAILED' });
    expect(await intakeOf(clientId)).toBeNull();
  });

  it('answers 404 for a client that does not exist', async () => {
    const res = await sign(tokenCoach, crypto.randomUUID());
    expect(res.status).toBe(404);
    expect(await problemOf(res)).toMatchObject({ code: 'NOT_FOUND', title: 'Resource not found' });
  });

  it("answers another coach's client, another organization's and a missing one with one 404", async () => {
    const mine = await addClient();
    const missing = await problemOf(await sign(tokenCoach, crypto.randomUUID()));

    const otherCoach = await sign(tokenOtherCoach, mine);
    expect(otherCoach.status).toBe(404);
    expect(await problemOf(otherCoach)).toEqual(missing);

    const otherOrg = await sign(tokenOtherOrg, mine);
    expect(otherOrg.status).toBe(404);
    expect(await problemOf(otherOrg)).toEqual(missing);

    const intoOtherOrg = await sign(tokenCoach, otherOrgClientId);
    expect(intoOtherOrg.status).toBe(404);
    expect(await problemOf(intoOtherOrg)).toEqual(missing);

    expect(await intakeOf(mine)).toBeNull();
    expect(await intakeOf(otherOrgClientId)).toBeNull();
    // Each caller can sign a client of their own, so only the scope kept them out.
    expect((await sign(tokenOtherCoach, await addClient(otherCoachId))).status).toBe(200);
  });

  it('answers 404 to a caller who reads the client but may not manage it', async () => {
    const clientId = await addClient();
    denied.add('client.manage');
    try {
      const read = await app.request(`/v1/clients/${clientId}`, {
        headers: { authorization: `Bearer ${tokenCoach}` },
      });
      expect(read.status).toBe(200);
      const res = await sign(tokenCoach, clientId);
      expect(res.status).toBe(404);
      expect(await problemOf(res)).toEqual(
        await problemOf(await sign(tokenCoach, crypto.randomUUID())),
      );
    } finally {
      denied.clear();
    }
    expect(await intakeOf(clientId)).toBeNull();
  });

  it('answers 403 to an admin with no coach profile, as a client edit does', async () => {
    const clientId = await addClient();
    const res = await sign(tokenAdmin, clientId);
    expect(res.status).toBe(403);
    expect(await problemOf(res)).toMatchObject({ code: 'COACH_REQUIRED' });
    expect(await intakeOf(clientId)).toBeNull();
  });
});

describe('the signed details (owner, 2026-12-24)', () => {
  const patch = (clientId: string, body: unknown) =>
    app.request(`/v1/clients/${clientId}`, {
      method: 'PATCH',
      headers: { authorization: `Bearer ${tokenCoach}`, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });

  it('keep what was signed when the client is edited afterwards', async () => {
    const clientId = await addClient();
    expect((await sign(tokenCoach, clientId)).status).toBe(200);
    expect((await patch(clientId, { name: 'New name' })).status).toBe(200);
    const form = await getIntakeForm(db, clientId);
    if (!form.ok) throw new Error(form.error.code);
    expect(form.value.details.name).toBe('Signature client');
    expect(form.value.detailsAsOf).toBeNull();
    expect(form.value.consentText).toBe(INTAKE_CONSENT_TEXT);
  });

  it('are the latest ones, and say so, for a client who signed before they were kept', async () => {
    const clientId = await addClient(seeded.coachId, {
      signaturePngBase64: SIGNATURE,
      signedAt: '2026-08-01T10:00:00Z',
    });
    const form = await getIntakeForm(db, clientId);
    if (!form.ok) throw new Error(form.error.code);
    expect(form.value.details.name).toBe('Signature client');
    expect(form.value.detailsAsOf).toMatch(/^\d{1,2} [A-Z][a-z]{2} \d{4}$/);
    expect(form.value.signedOn).toBe('1 Aug 2026, 15:00');
  });

  it('hold the last value of each measurement, not only those of the last weigh-in', async () => {
    const clientId = await addClient();
    const vitals = (body: unknown) => post(tokenCoach, `/v1/clients/${clientId}/vitals`, body);
    expect((await vitals({ weightKg: 72.4, waistCm: 84, armCm: 31, thighCm: 56 })).status).toBe(
      200,
    );
    expect((await vitals({ weightKg: 71.9, armLeftCm: 30, armRightCm: 30.5 })).status).toBe(200);
    expect((await sign(tokenCoach, clientId)).status).toBe(200);
    const details = (await intakeOf(clientId))?.details;
    expect(details?.weightKg).toBe(71.9);
    expect(details?.measurements).toEqual({
      waistCm: 84,
      armLeftCm: 30,
      armRightCm: 30.5,
      thighCm: 56,
    });
  });

  it('cannot be skipped by putting a signature in a create or an edit', async () => {
    const created = await post(tokenCoach, '/v1/clients', {
      name: 'Back door',
      sex: 'F',
      intake: SIGNED,
    });
    expect(created.status).toBe(422);
    const clientId = await addClient();
    expect((await patch(clientId, { intake: SIGNED })).status).toBe(422);
    expect(await intakeOf(clientId)).toBeNull();
  });

  it('cannot be replaced or removed through a client edit', async () => {
    const clientId = await addClient();
    expect((await sign(tokenCoach, clientId)).status).toBe(200);
    const before = await intakeOf(clientId);
    const res = await patch(clientId, { name: 'Changed', intake: {} });
    expect(res.status).toBe(409);
    expect((await problemOf(res)).code).toBe('ALREADY_SIGNED');
    expect(await intakeOf(clientId)).toEqual(before);
    expect((await patch(await addClient(), { intake: { heightDisplayUnit: 'cm' } })).status).toBe(
      200,
    );
  });
});

const plain = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 4, background: '#00000000' } });
const drawn = readFileSync(path.join(import.meta.dirname, 'signature-drawn.txt'), 'utf8');
const rows = (filter: number) =>
  Buffer.concat(
    Array.from({ length: 40 }, () => Buffer.concat([Buffer.of(filter), Buffer.alloc(64 * 4)])),
  );
const pngWith = async ({ data, length = data.length }: { data: Buffer; length?: number }) => {
  const good = await plain(64, 40).png().toBuffer();
  const start = good.indexOf('IDAT') - 4;
  const block = Buffer.concat([Buffer.alloc(4), Buffer.from('IDAT'), data, Buffer.alloc(4)]);
  block.writeUInt32BE(length, 0);
  block.writeUInt32BE(crc32(block.subarray(4, -4)), block.length - 4);
  return Buffer.concat([good.subarray(0, start), block, good.subarray(-12)]).toString('base64');
};
const UNREADABLE: [string, () => Promise<string>][] = [
  ['text', () => Promise.resolve('A'.repeat(60))],
  ['half of a PNG', () => Promise.resolve(drawn.slice(0, drawn.length / 2))],
  ['a JPEG', async () => (await plain(320, 180).jpeg().toBuffer()).toString('base64')],
  [
    'an SVG',
    () =>
      Promise.resolve(
        Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>').toString(
          'base64',
        ),
      ),
  ],
  [
    'a PNG over 4,000,000 pixels',
    async () => (await plain(2001, 2000).png().toBuffer()).toString('base64'),
  ],
  [
    'a PNG wider than 5,000 pixels',
    async () => (await plain(5001, 1).png().toBuffer()).toString('base64'),
  ],
  [
    'a PNG taller than 5,000 pixels',
    async () => (await plain(1, 5001).png().toBuffer()).toString('base64'),
  ],
  ['a PNG with damaged picture data', () => pngWith({ data: Buffer.alloc(40, 0xff) })],
  ['a PNG with an unknown row filter', () => pngWith({ data: deflateSync(rows(9)) })],
  ['a PNG with a wrong block length', () => pngWith({ data: deflateSync(rows(0)), length: 9_999 })],
];
const person = { name: 'Signature client', sex: 'F', heightCm: 165, activityLevel: 1.375 };
const send = (method: string, url: string, body?: unknown) =>
  app.request(url, {
    method,
    headers: { authorization: `Bearer ${tokenCoach}`, 'content-type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

describe('a signature has to be a readable PNG image', () => {
  it.each(UNREADABLE)('answers 422 for %s, and stores nothing', async (_label, image) => {
    const clientId = await addClient();
    const res = await sign(tokenCoach, clientId, { ...SIGNED, signaturePngBase64: await image() });
    expect(res.status).toBe(422);
    expect(await problemOf(res)).toMatchObject({
      code: 'VALIDATION_FAILED',
      errors: [{ pointer: '#/signaturePngBase64', detail: 'Must be a readable PNG image' }],
    });
    expect(await intakeOf(clientId)).toBeNull();
  });

  it.each<[string, () => Promise<string>]>([
    ['drawn in a browser', () => Promise.resolve(drawn)],
    ['sent as a data URL', () => Promise.resolve(`data:image/png;base64,${drawn}`)],
    [
      'of 5,000 x 800 pixels',
      async () => (await plain(5000, 800).png().toBuffer()).toString('base64'),
    ],
  ])('stores a signature %s as it came, and the PDF shows it', async (_label, make) => {
    const image = await make();
    const clientId = await addClient();
    expect(
      (await sign(tokenCoach, clientId, { ...SIGNED, signaturePngBase64: image })).status,
    ).toBe(200);
    expect(await intakeOf(clientId)).toMatchObject({ ...SIGNED, signaturePngBase64: image });
    const pdf = await send('GET', `/v1/clients/${clientId}/credentials.pdf`);
    expect(pdf.status).toBe(200);
    expect(Buffer.from(await pdf.arrayBuffer()).toString('latin1')).toMatch(/\/Subtype \/Image/);
  });

  it('is checked at onboarding too', async () => {
    const res = await send('POST', '/v1/clients/onboard', {
      client: { ...person, intake: { ...SIGNED, signaturePngBase64: 'A'.repeat(60) } },
      vitals: { weightKg: 70 },
      goal: { preset: 'LOSE', rate: 'STANDARD', startWeightKg: 70, targetWeightKg: 64 },
    });
    expect(res.status).toBe(422);
    expect((await problemOf(res)).errors?.map(({ pointer }) => pointer)).toEqual([
      '#/client/intake/signaturePngBase64',
    ]);
  });

  it.each(UNREADABLE)('the PDF says that a stored %s is unreadable', async (_label, image) => {
    const stored = await image();
    const clientId = await addClient(seeded.coachId, { ...SIGNED, signaturePngBase64: stored });
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      const res = await send('GET', `/v1/clients/${clientId}/credentials.pdf`);
      expect(res.status).toBe(422);
      expect(await problemOf(res)).toMatchObject({ code: 'SIGNATURE_UNREADABLE' });
      expect(log).toHaveBeenCalledTimes(1);
      const line = inspect(log.mock.calls, { depth: null });
      expect(line).toContain("the stored signature can't be read");
      for (const secret of [stored.slice(0, 40), 'Signature client', clientId])
        expect(line).not.toContain(secret);
    } finally {
      log.mockRestore();
    }
  });
});
