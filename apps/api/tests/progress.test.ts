import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { TOKEN_TRANSPORT_BODY, TOKEN_TRANSPORT_HEADER } from '@gymos/core';
import type * as Rbac from '@gymos/core/rbac';
import { schema as s, seed, type Db, type SeedResult } from '@gymos/db';
import { hashPassword, resetPrincipalCache } from '@gymos/modules/identity';
import {
  resetManifestCache,
  resetRegistryCache,
  tenantManifestSchema,
} from '@gymos/modules/tenancy';
import { buildApp, type App } from '../src/app';
import { progressResponse } from '../src/schemas';

/** Actions `can` refuses whatever the role, so a test can take away one read at a time. */
const denied = vi.hoisted(() => new Set<string>());
vi.mock('@gymos/core/rbac', async (importOriginal) => {
  const actual = await importOriginal<typeof Rbac>();
  return {
    ...actual,
    can: (...args: Parameters<typeof actual.can>) => !denied.has(args[1]) && actual.can(...args),
  };
});

const JWT_SECRET = 'a-test-jwt-access-secret-that-is-long-enough';
const PASSWORD = 'progress-test-password';
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;
const TARGETS = { kcal: 2000, proteinG: 150, fatG: 65, carbsG: 180, fiberG: 28 };

const manifest = tenantManifestSchema.parse(
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '../../../infra/tenants/pilot.json'), 'utf8'),
  ),
);

type Series = ReturnType<typeof progressResponse.parse>;

let app: App;
let db: Db;
let seeded: SeedResult;
/** The seeded coach: COACH and org-wide ORG_ADMIN, assigned the demo client. */
let tokenCoach = '';
/** A COACH-only coach in the same outlet, assigned one client of their own. */
let tokenOtherCoach = '';
/** The org-wide admin and coach of another organization. */
let tokenOtherOrg = '';
let otherCoachClientId = '';
let otherOrgClientId = '';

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
  const [coach] = await db.insert(s.coaches).values({ userId: user.id }).returning();
  if (!coach) throw new Error('coach insert failed');
  return coach.id;
};

const addAssignedClient = async (name: string, outletId: string, coachId: string) => {
  const [client] = await db.insert(s.clients).values({ outletId, name, sex: 'F' }).returning();
  if (!client) throw new Error('client insert failed');
  await db.insert(s.coachAssignments).values({ coachId, clientId: client.id, outletId });
  return client.id;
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

const call = (token: string, url: string, body?: unknown) =>
  app.request(url, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

const progressUrl = (clientId: string) => `/v1/clients/${clientId}/progress`;

const seriesOf = async (token: string, clientId: string): Promise<Series> => {
  const res = await call(token, progressUrl(clientId));
  expect(res.status).toBe(200);
  return progressResponse.parse(await res.json());
};

/** A problem body without its per-request id, to compare two answers. */
const problemOf = async (res: Response) => {
  const { requestId: _requestId, ...rest } = (await res.json()) as Record<string, unknown>;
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
  const { coachId, demoClientId, orgId, outletId } = seeded;
  await db.insert(s.mealPlans).values({
    clientId: demoClientId,
    coachId,
    outletId,
    version: 1,
    status: 'PUBLISHED',
    targets: TARGETS,
    publishedAt: '2026-11-20T10:00:00Z',
  });

  const otherCoachId = await addUser('coach-b@pilot.local', [{ role: 'COACH', orgId, outletId }]);
  otherCoachClientId = await addAssignedClient('Coach B client', outletId, otherCoachId);

  const [otherOrg] = await db.insert(s.organizations).values({ name: 'Other Chain' }).returning();
  if (!otherOrg) throw new Error('org insert failed');
  const [otherOutlet] = await db
    .insert(s.outlets)
    .values({ orgId: otherOrg.id, name: 'Other Branch', timezone: 'Asia/Karachi' })
    .returning();
  if (!otherOutlet) throw new Error('outlet insert failed');
  const otherOrgCoachId = await addUser('admin@other.local', [
    { role: 'COACH', orgId: otherOrg.id, outletId: otherOutlet.id },
    { role: 'ORG_ADMIN', orgId: otherOrg.id },
  ]);
  otherOrgClientId = await addAssignedClient('Other org client', otherOutlet.id, otherOrgCoachId);

  app = buildApp({ db, manifest, env: { JWT_ACCESS_SECRET: JWT_SECRET, AI_MODE: 'fallback' } });
  tokenCoach = await login('coach@pilot.local');
  tokenOtherCoach = await login('coach-b@pilot.local');
  tokenOtherOrg = await login('admin@other.local');
});

describe('GET /v1/clients/{clientId}/progress', () => {
  it('answers 200 with exactly the documented shape', async () => {
    const res = await call(tokenCoach, progressUrl(seeded.demoClientId));
    expect(res.status).toBe(200);
    const body: unknown = await res.json();
    // parse() drops keys the schema doesn't document, so equality also rules out extra fields.
    expect(progressResponse.parse(body)).toEqual(body);
  });

  it('puts check-ins with weight and change, vitals and the plan publish on one axis', async () => {
    const series = await seriesOf(tokenCoach, seeded.demoClientId);
    const dates = series.events.map((e) => e.date);
    expect(dates).toEqual([...dates].sort());
    expect(new Set(series.events.map((e) => e.kind))).toEqual(
      new Set(['CHECK_IN', 'VITALS', 'PLAN_PUBLISHED']),
    );
    const checkIns = series.events.filter((e) => e.kind === 'CHECK_IN');
    // The seed: seven completed weekly check-ins and the one due now.
    expect(checkIns.map((e) => e.status)).toEqual([
      ...Array.from({ length: 7 }, () => 'COMPLETED'),
      'DUE',
    ]);
    expect(series.events.filter((e) => e.kind === 'PLAN_PUBLISHED')).toEqual([
      expect.objectContaining({ version: 1, status: 'PUBLISHED', date: '2026-11-20' }),
    ]);
    expect(series.goal?.status).toBe('ACTIVE');
  });

  it('dates every check-in by its scheduled day, as History does (bug 4)', async () => {
    const series = await seriesOf(tokenCoach, seeded.demoClientId);
    const res = await call(tokenCoach, `/v1/clients/${seeded.demoClientId}/check-ins`);
    const history = (await res.json()) as { items: { id: string; scheduledFor: string }[] };
    const scheduled = new Map(history.items.map((c) => [c.id, c.scheduledFor]));
    const checkIns = series.events.filter((e) => e.kind === 'CHECK_IN');
    expect(checkIns.length).toBe(history.items.length);
    for (const e of checkIns) expect(e.date).toBe(scheduled.get(e.id));
  });

  it('sends every date-only field as YYYY-MM-DD and every instant as ISO 8601', async () => {
    const series = await seriesOf(tokenCoach, seeded.demoClientId);
    const dates = [
      series.today,
      series.goal?.startDate,
      ...series.events.map((e) => e.date),
      ...(series.goal?.targetDate === null ? [] : [series.goal?.targetDate]),
    ];
    for (const date of dates) expect(date).toMatch(DATE_ONLY);
    const instants = series.events.flatMap((e) =>
      e.kind === 'VITALS'
        ? [e.recordedAt]
        : e.kind === 'PLAN_PUBLISHED'
          ? [e.publishedAt]
          : e.completedAt === null
            ? []
            : [e.completedAt],
    );
    expect(instants.length).toBeGreaterThan(0);
    for (const at of instants) expect(at).toMatch(INSTANT);
  });

  it('shows a back-dated reading on the day picked, in the series and in GET vitals', async () => {
    // A coach in Karachi picks 7 Aug for a 01:30 reading: 20:30 on the 6th in UTC.
    const picked = await call(tokenCoach, `/v1/clients/${otherCoachClientId}/vitals`, {
      recordedAt: '2026-08-07T01:30:00+05:00',
      weightKg: 70.2,
    });
    expect(picked.status).toBe(200);
    const { id } = (await picked.json()) as { id: string };

    const list = await call(tokenCoach, `/v1/clients/${otherCoachClientId}/vitals`);
    const items = ((await list.json()) as { items: { id: string; recordedOn: string }[] }).items;
    expect(items.find((v) => v.id === id)?.recordedOn).toBe('2026-08-07');

    const series = await seriesOf(tokenCoach, otherCoachClientId);
    expect(series.events.find((e) => e.id === id)).toMatchObject({
      kind: 'VITALS',
      date: '2026-08-07',
      recordedAt: '2026-08-06T20:30:00.000Z',
      weightKg: 70.2,
    });
  });

  it('answers 404 for a client that does not exist', async () => {
    const res = await call(tokenCoach, progressUrl(crypto.randomUUID()));
    expect(res.status).toBe(404);
  });
});

describe('progress authorization', () => {
  it("answers another coach in the same outlet 404 for a client that isn't theirs", async () => {
    expect((await call(tokenOtherCoach, progressUrl(otherCoachClientId))).status).toBe(200);
    const res = await call(tokenOtherCoach, progressUrl(seeded.demoClientId));
    expect(res.status).toBe(404);
    const missing = await call(tokenOtherCoach, progressUrl(crypto.randomUUID()));
    expect(await problemOf(res)).toEqual(await problemOf(missing));
  });

  it("answers 404 across organizations, the same as a missing client's", async () => {
    for (const [token, own, foreign] of [
      [tokenCoach, seeded.demoClientId, otherOrgClientId],
      [tokenOtherOrg, otherOrgClientId, seeded.demoClientId],
    ] as const) {
      expect((await call(token, progressUrl(own))).status).toBe(200);
      const res = await call(token, progressUrl(foreign));
      expect(res.status).toBe(404);
      const missing = await call(token, progressUrl(crypto.randomUUID()));
      expect(await problemOf(res)).toEqual(await problemOf(missing));
    }
  });

  // No real role holds three of the four reads, so `can` refuses one at a time instead.
  it.each(['checkin.read', 'vitals.read', 'plan.read', 'goal.read'])(
    'answers 404 to a coach who may read everything but %s',
    async (action) => {
      try {
        denied.add(action);
        const res = await call(tokenCoach, progressUrl(seeded.demoClientId));
        expect(res.status).toBe(404);
        expect(await res.text()).not.toContain('Adnan');
      } finally {
        denied.clear();
      }
      expect((await call(tokenCoach, progressUrl(seeded.demoClientId))).status).toBe(200);
    },
  );
});
