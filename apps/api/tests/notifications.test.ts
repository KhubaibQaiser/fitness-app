import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema, seed, type Db } from '@gymos/db';
import { hashPassword, resetPrincipalCache } from '@gymos/modules/identity';
import { notify } from '@gymos/modules/notifications';
import {
  resetManifestCache,
  resetRegistryCache,
  tenantManifestSchema,
} from '@gymos/modules/tenancy';
import { buildApp, type App } from '../src/app';

const JWT_SECRET = 'a-test-jwt-access-secret-that-is-long-enough';
const COACH_PASSWORD = 'pilot-coach-test-password';

/**
 * The ECMAScript date-time string format: ISO 8601 with 'T', milliseconds and an offset.
 * Node's Date also accepts Postgres's '2026-08-06 10:46:52.235+00'; Hermes does not (B6),
 * so assert the shape rather than parsing.
 */
const ISO_WITH_OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}(?:Z|[+-]\d{2}:\d{2})$/;

let app: App;
let accessToken = '';
let demoClientId = '';
let demoName = '';
let strangerClientId = '';
let checkInId = '';

const manifest = tenantManifestSchema.parse(
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '../../../infra/tenants/pilot.json'), 'utf8'),
  ),
);

beforeAll(async () => {
  resetManifestCache();
  resetRegistryCache();
  resetPrincipalCache();
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, {
    migrationsFolder: path.resolve(import.meta.dirname, '../../../packages/db/migrations'),
  });
  const db = pglite as unknown as Db;
  const seeded = await seed(db, {
    coachPasswordHash: await hashPassword(COACH_PASSWORD),
    tenantManifest: manifest as unknown as Record<string, unknown>,
    tenantSlug: manifest.slug,
  });

  // One read alert with a known instant written in +05:00, one fresh alert through the real path.
  await db.insert(schema.notifications).values({
    recipientUserId: seeded.coachUserId,
    type: 'PLAN_PUBLISHED',
    payload: {},
    createdAt: '2026-08-06 22:48:12.345+05',
    readAt: '2026-08-07 09:00:00+05',
  });
  await notify(db, {
    recipientUserId: seeded.coachUserId,
    type: 'CHECKIN_OVERDUE',
    priority: 'HIGH',
    payload: {},
  });

  // Inbox design 10.2: a plan-blocked notice names no client; an overdue notice's day count goes stale.
  demoClientId = seeded.demoClientId;
  const [demo] = await db
    .select({ name: schema.clients.name })
    .from(schema.clients)
    .where(eq(schema.clients.id, demoClientId));
  demoName = demo?.name ?? '';
  const [checkIn] = await db
    .select({ id: schema.checkIns.id, zone: schema.outlets.timezone })
    .from(schema.checkIns)
    .innerJoin(schema.outlets, eq(schema.outlets.id, schema.checkIns.outletId))
    .where(eq(schema.checkIns.clientId, demoClientId))
    .limit(1);
  if (checkIn === undefined) throw new Error('seed has no check-in for the demo client');
  checkInId = checkIn.id;
  await db
    .update(schema.checkIns)
    .set({
      // Five calendar days back in the outlet's zone ('en-CA' formats as YYYY-MM-DD).
      scheduledFor: new Intl.DateTimeFormat('en-CA', { timeZone: checkIn.zone }).format(
        Date.now() - 5 * 86_400_000,
      ),
    })
    .where(eq(schema.checkIns.id, checkInId));
  await notify(db, {
    recipientUserId: seeded.coachUserId,
    type: 'PLAN_NEEDS_REVIEW',
    payload: { clientId: demoClientId, planId: demoClientId, violation: { allergen: 'peanut' } },
  });
  await notify(db, {
    recipientUserId: seeded.coachUserId,
    type: 'CHECKIN_OVERDUE',
    payload: { checkInId, clientId: demoClientId, clientName: 'Stored name', overdueDays: 3 },
  });
  // Another organization's client, named in a notice to this coach: its name must not come back.
  const [org] = await db.insert(schema.organizations).values({ name: 'Elsewhere' }).returning();
  const [outlet] = await db
    .insert(schema.outlets)
    .values({ orgId: org?.id ?? '', name: 'Elsewhere', timezone: 'Asia/Karachi' })
    .returning();
  const [stranger] = await db
    .insert(schema.clients)
    .values({ outletId: outlet?.id ?? '', name: 'Stranger Client', sex: 'F' })
    .returning();
  strangerClientId = stranger?.id ?? '';
  await notify(db, {
    recipientUserId: seeded.coachUserId,
    type: 'PLAN_NEEDS_REVIEW',
    payload: { clientId: strangerClientId, violation: { allergen: 'egg' } },
  });
  // Another user's notice never shows in this coach's list.
  const [other] = await db.insert(schema.users).values({ name: 'Other user' }).returning();
  await notify(db, {
    recipientUserId: other?.id ?? '',
    type: 'RED_FLAG',
    payload: { clientId: demoClientId, clientName: 'Not yours' },
  });

  app = buildApp({
    db,
    manifest,
    env: { JWT_ACCESS_SECRET: JWT_SECRET, AI_MODE: 'fallback' },
  });
  const login = await app.request('/v1/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'coach@pilot.local', password: COACH_PASSWORD }),
  });
  accessToken = ((await login.json()) as { accessToken: string }).accessToken;
});

describe('GET /v1/notifications timestamps', () => {
  it('emits createdAt and readAt as ISO 8601 with T and an offset', async () => {
    const res = await app.request('/v1/notifications', {
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(res.status).toBe(200);
    const { items } = (await res.json()) as {
      items: { type: string; createdAt: string; readAt: string | null }[];
    };
    expect(items).toHaveLength(5);
    for (const n of items) {
      expect(n.createdAt).toMatch(ISO_WITH_OFFSET);
      if (n.readAt !== null) expect(n.readAt).toMatch(ISO_WITH_OFFSET);
    }

    const published = items.find((n) => n.type === 'PLAN_PUBLISHED');
    expect(published?.createdAt).toBe('2026-08-06T17:48:12.345Z');
    expect(published?.readAt).toBe('2026-08-07T04:00:00.000Z');
    expect(items.find((n) => n.type === 'CHECKIN_OVERDUE')?.readAt).toBeNull();
  });
});

describe('GET /v1/notifications names and counts (Inbox design 10.2)', () => {
  type Item = {
    type: string;
    payload: Record<string, unknown>;
    clientName: string | null;
    overdueDays: number | null;
  };
  const list = async (): Promise<Item[]> => {
    const res = await app.request('/v1/notifications', {
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(res.status).toBe(200);
    return ((await res.json()) as { items: Item[] }).items;
  };

  it("names a plan-blocked notice's client from the client row", async () => {
    const plan = (await list()).find(
      (n) => n.type === 'PLAN_NEEDS_REVIEW' && n.payload.clientId === demoClientId,
    );
    expect(plan?.clientName).toBe(demoName);
  });

  it("counts an overdue notice's days from its check-in's date today, not the stored count", async () => {
    const overdue = (await list()).find((n) => n.payload.checkInId === checkInId);
    expect(overdue).toMatchObject({ clientName: 'Stored name', overdueDays: 5 });
  });

  it("never names another organization's client, and never lists another user's notice", async () => {
    const items = await list();
    const stranger = items.find((n) => n.payload.clientId === strangerClientId);
    expect(stranger?.clientName).toBeNull();
    expect(items.some((n) => n.clientName === 'Not yours')).toBe(false);
  });

  it('refuses the list without a token', async () => {
    expect((await app.request('/v1/notifications')).status).toBe(401);
  });
});
