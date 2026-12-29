import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { and, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it } from 'vitest';
import { TOKEN_TRANSPORT_BODY, TOKEN_TRANSPORT_HEADER } from '@gymos/core';
import { schema as s, seed, type Db, type SeedResult } from '@gymos/db';
import { hashPassword } from '@gymos/modules/identity';
import {
  resetManifestCache,
  resetRegistryCache,
  tenantManifestSchema,
} from '@gymos/modules/tenancy';
import { buildApp, type App } from '../src/app';
import { rosterPage, todayResponse } from '../src/schemas';

const JWT_SECRET = 'a-test-jwt-access-secret-that-is-long-enough';
const PASSWORD = 'roster-test-password';
const BULK = 120;
const PAGE = 50;
const TARGETS = { kcal: 2000, proteinG: 150, fatG: 65, carbsG: 180, fiberG: 28 };
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

type Page = ReturnType<typeof rosterPage.parse>;
type Row = Page['items'][number];
type Status = NonNullable<Row['status']>;
type Role = 'COACH' | 'ORG_ADMIN' | 'OUTLET_ADMIN' | 'FRONT_DESK' | 'CLIENT';

const manifest = tenantManifestSchema.parse(
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '../../../infra/tenants/pilot.json'), 'utf8'),
  ),
);

let app: App;
let db: Db;
let seeded: SeedResult;
let queryCount = 0;
const token = {
  pilot: '',
  joined: '',
  otherOrg: '',
  member: '',
  admin: '',
  manager: '',
  desk: '',
};
const ids = { field: '', joinedClient: '', otherOrgClient: '', branchClient: '', archived: '' };

const pad = (n: number) => String(n).padStart(2, '0');

/** The seeded outlet's calendar day (YYYY-MM-DD), offset by `days`. Karachi has no DST. */
const outletDay = (days: number) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(
    Date.now() + days * 86_400_000,
  );

const addUser = async (
  email: string,
  roles: { role: Role; orgId: string; outletId?: string }[],
): Promise<{ userId: string; coachId: string | null }> => {
  const [user] = await db
    .insert(s.users)
    .values({ email, name: email, passwordHash: await hashPassword(PASSWORD) })
    .returning();
  if (!user) throw new Error('user insert failed');
  await db.insert(s.memberships).values(roles.map((r) => ({ userId: user.id, ...r })));
  if (!roles.some((r) => r.role === 'COACH')) return { userId: user.id, coachId: null };
  const [coach] = await db.insert(s.coaches).values({ userId: user.id }).returning();
  if (!coach) throw new Error('coach insert failed');
  return { userId: user.id, coachId: coach.id };
};

/** An active client in `outletId`, assigned to `coachId` (to no one when null). */
const addClient = async (
  name: string,
  outletId: string,
  coachId: string | null,
  status: 'active' | 'archived' = 'active',
): Promise<string> => {
  const [client] = await db
    .insert(s.clients)
    .values({ outletId, name, sex: 'F', status })
    .returning();
  if (!client) throw new Error('client insert failed');
  if (coachId !== null) {
    await db.insert(s.coachAssignments).values({ coachId, clientId: client.id, outletId });
  }
  return client.id;
};

/** An active goal with one DUE check-in on `dueOn`. */
const addDue = async (clientId: string, outletId: string, dueOn: string) => {
  const [goal] = await db
    .insert(s.clientGoals)
    .values({
      clientId,
      outletId,
      preset: 'LOSE',
      rate: 'STANDARD',
      startDate: '2026-09-01',
      startWeightKg: 90,
      expectedWeeklyDeltaKg: -0.5,
    })
    .returning();
  if (!goal) throw new Error('goal insert failed');
  await db
    .insert(s.checkIns)
    .values({ clientId, outletId, goalId: goal.id, scheduledFor: dueOn, status: 'DUE' });
};

/** The attention model's stored reasons, as the check-in verdicts and the nightly job write them. */
const addAttention = async (clientId: string, ...codes: [string, number][]) => {
  await db.insert(s.clientAttention).values({
    clientId,
    score: codes[0]?.[1] ?? 0,
    reasons: codes.map(([code, weight]) => ({ code, weight, since: '2026-11-01T00:00:00Z' })),
    computedAt: '2026-11-01T00:00:00Z',
  });
};

const login = async (email: string): Promise<string> => {
  const res = await app.request('/v1/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  expect(res.status).toBe(200);
  return ((await res.json()) as { accessToken: string }).accessToken;
};

const request = (bearer: string, url: string) =>
  app.request(url, { headers: { authorization: `Bearer ${bearer}` } });

const roster = (bearer: string, params: Record<string, string> = {}) =>
  request(bearer, `/v1/roster?${new URLSearchParams(params).toString()}`);

const getPage = async (bearer: string, params: Record<string, string> = {}): Promise<Page> => {
  const res = await roster(bearer, params);
  expect(res.status).toBe(200);
  return rosterPage.parse(await res.json());
};

/** Every page for one query, in order, following nextCursor to the end. */
const walk = async (bearer: string, params: Record<string, string> = {}): Promise<Page[]> => {
  const pages = [await getPage(bearer, params)];
  for (let cursor = pages[0]?.nextCursor; cursor; cursor = pages.at(-1)?.nextCursor) {
    pages.push(await getPage(bearer, { ...params, cursor }));
    if (pages.length > 20) throw new Error('pagination did not end');
  }
  return pages;
};

const rowsOf = async (bearer: string, params: Record<string, string> = {}) =>
  (await walk(bearer, params)).flatMap((p) => p.items);

const activeOrgClientIds = async (orgId: string): Promise<string[]> => {
  const rows = await db
    .select({ id: s.clients.id })
    .from(s.clients)
    .innerJoin(s.outlets, eq(s.outlets.id, s.clients.outletId))
    .where(and(eq(s.outlets.orgId, orgId), eq(s.clients.status, 'active')));
  return rows.map((r) => r.id).sort();
};

/** Most urgent first (O200): red flag, overdue, off track, due today, new, then on track. */
const STATUS_ORDER = ['RED_FLAG', 'CHECKIN_OVERDUE', 'OFF_TRACK', 'CHECKIN_DUE', 'NEW_CLIENT'];
const rankOf = (status: Status) =>
  status.code === null ? STATUS_ORDER.length : STATUS_ORDER.indexOf(status.code);
/** The Needs you chip (O200): what needs the coach, and a check-in due today. */
const needsYou = (r: Row) => r.status?.needsAttention === true || r.status?.code === 'CHECKIN_DUE';
/** Inside the overdue rank the longest overdue comes first. */
const overdueDays = (status: Status) =>
  status.code === 'CHECKIN_OVERDUE' ? -(status.daysOverdue ?? 0) : 0;

const SORT_VALUE = {
  status: (r: Row) =>
    r.status === null ? null : ([rankOf(r.status), overdueDays(r.status), r.name] as const),
  name: (r: Row) => r.name,
  lastCheckIn: (r: Row) => r.lastCheckInOn,
  nextDue: (r: Row) => r.nextDueOn,
  weight: (r: Row) => r.weightKg,
  weightChange: (r: Row) => r.weightChangeKg,
  adherence: (r: Row) => r.lastAdherence,
} as const;

const byName = (a: string, b: string) => a.localeCompare(b, 'en', { sensitivity: 'base' });

/** a sorts at or before b: by value in `dir` with nulls last, then by id ascending. */
const inOrder = (sort: keyof typeof SORT_VALUE, dir: 'asc' | 'desc', a: Row, b: Row): boolean => {
  const va = SORT_VALUE[sort](a);
  const vb = SORT_VALUE[sort](b);
  if (va === null || vb === null) return vb === null && (va !== null || a.id < b.id);
  const byValue =
    typeof va === 'object' && typeof vb === 'object'
      ? va[0] - vb[0] || va[1] - vb[1] || byName(va[2], vb[2])
      : typeof va === 'string' && typeof vb === 'string' && sort === 'name'
        ? byName(va, vb)
        : va < vb
          ? -1
          : va > vb
            ? 1
            : 0;
  if (byValue !== 0) return dir === 'asc' ? byValue < 0 : byValue > 0;
  return a.id < b.id;
};

beforeAll(async () => {
  resetManifestCache();
  resetRegistryCache();
  const pglite = drizzle(new PGlite(), {
    schema: s,
    logger: {
      logQuery: () => {
        queryCount += 1;
      },
    },
  });
  await migrate(pglite, {
    migrationsFolder: path.resolve(import.meta.dirname, '../../../packages/db/migrations'),
  });
  db = pglite as unknown as Db;
  seeded = await seed(db, {
    coachPasswordHash: await hashPassword(PASSWORD),
    tenantManifest: manifest as unknown as Record<string, unknown>,
    tenantSlug: manifest.slug,
  });
  const { outletId, coachId, coachUserId, orgId } = seeded;

  // Bulk clients with repeated names and sort values, so ties and nulls cross page boundaries.
  const bulk = await db
    .insert(s.clients)
    .values(
      Array.from({ length: BULK }, (_, i) => ({
        outletId,
        name: i % 10 === 0 ? 'Same Name' : `Bulk ${String(i).padStart(3, '0')}`,
        sex: 'M' as const,
      })),
    )
    .returning({ id: s.clients.id });
  await db
    .insert(s.coachAssignments)
    .values(bulk.map((c) => ({ coachId, clientId: c.id, outletId })));
  const withGoal = bulk.flatMap((c, i) => (i % 4 === 0 ? [] : [{ ...c, i }]));
  const goals = await db
    .insert(s.clientGoals)
    .values(
      withGoal.map(({ id, i }) => ({
        clientId: id,
        outletId,
        preset: (['LOSE', 'GAIN', 'MAINTAIN'] as const)[i % 3] ?? 'LOSE',
        rate: 'STANDARD' as const,
        startDate: '2026-01-01',
        startWeightKg: 70 + (i % 5),
        expectedWeeklyDeltaKg: -0.5,
      })),
    )
    .returning({ id: s.clientGoals.id, clientId: s.clientGoals.clientId });
  const indexOf = new Map(withGoal.map(({ id, i }) => [id, i]));
  await db.insert(s.checkIns).values(
    goals.flatMap((g) => {
      const i = indexOf.get(g.clientId) ?? 0;
      const due = {
        clientId: g.clientId,
        outletId,
        goalId: g.id,
        // Some overdue, some due today, most later: the status sort has ties in every group.
        scheduledFor: outletDay((i % 28) - 3),
        status: 'DUE' as const,
      };
      if (i % 2 !== 0) return [due];
      return [
        due,
        {
          clientId: g.clientId,
          outletId,
          goalId: g.id,
          scheduledFor: `2026-${pad(1 + (i % 10))}-${pad(1 + (i % 27))}`,
          status: 'COMPLETED' as const,
          completedAt: '2026-11-01T10:00:00Z',
          adherenceRating: i % 6 === 0 ? null : 1 + (i % 5),
        },
      ];
    }),
  );
  await db.insert(s.clientAttention).values(
    bulk.flatMap((c, i) =>
      i % 7 === 0
        ? [
            {
              clientId: c.id,
              score: 60,
              reasons: [
                {
                  code: i % 2 === 0 ? 'OFF_TRACK' : 'NEW_CLIENT',
                  weight: 60,
                  since: '2026-11-01T00:00:00Z',
                },
              ],
              computedAt: '2026-11-01T00:00:00Z',
            },
          ]
        : [],
    ),
  );
  await db.insert(s.vitals).values(
    bulk.flatMap((c, i) =>
      i % 3 === 0
        ? []
        : [
            {
              clientId: c.id,
              outletId,
              recordedAt: '2026-11-15T08:00:00Z',
              recordedBy: coachUserId,
              weightKg: 60 + (i % 17) + 0.25,
            },
          ],
    ),
  );
  await db.insert(s.mealPlans).values(
    bulk.flatMap((c, i) =>
      i % 5 === 0
        ? [
            {
              clientId: c.id,
              coachId,
              outletId,
              version: 1,
              status: i % 10 === 0 ? ('PUBLISHED' as const) : ('DRAFT' as const),
              targets: TARGETS,
            },
          ]
        : [],
    ),
  );

  // One client with known values for every row field.
  ids.field = await addClient('Field Check', outletId, coachId);
  const [fieldGoal] = await db
    .insert(s.clientGoals)
    .values({
      clientId: ids.field,
      outletId,
      preset: 'LOSE',
      rate: 'STANDARD',
      startDate: '2026-09-01',
      startWeightKg: 80,
      expectedWeeklyDeltaKg: -0.5,
    })
    .returning();
  if (!fieldGoal) throw new Error('goal insert failed');
  await db.insert(s.vitals).values(
    [
      { recordedAt: '2026-10-01T08:00:00Z', weightKg: 81.2 },
      { recordedAt: '2026-11-20T08:00:00Z', weightKg: 78.3 },
      { recordedAt: '2026-11-25T08:00:00Z', weightKg: null, restingHr: 60 },
    ].map((v) => ({ ...v, clientId: ids.field, outletId, recordedBy: coachUserId })),
  );
  await db.insert(s.checkIns).values(
    [
      { scheduledFor: '2026-11-10', status: 'COMPLETED' as const, adherenceRating: 3 },
      { scheduledFor: '2026-11-17', status: 'COMPLETED' as const, adherenceRating: 4 },
      { scheduledFor: outletDay(-5), status: 'DUE' as const, adherenceRating: null },
    ].map((c) => ({ ...c, clientId: ids.field, outletId, goalId: fieldGoal.id })),
  );
  await db.insert(s.mealPlans).values(
    (['SUPERSEDED', 'PUBLISHED', 'DRAFT', 'ARCHIVED'] as const).map((status, k) => ({
      clientId: ids.field,
      coachId,
      outletId,
      version: k + 1,
      status,
      targets: TARGETS,
    })),
  );

  // One client per status, each with the stored reasons and check-ins that decide it.
  const flag = await addClient('Status Flag', outletId, coachId);
  await addAttention(flag, ['RED_FLAG', 100]);
  await addDue(flag, outletId, outletDay(-3));
  // Overdue with no stored reason yet: the nightly job hasn't run.
  await addDue(await addClient('Status Late', outletId, coachId), outletId, outletDay(-7));
  // A stored overdue reason with no due check-in left: stale, so on track.
  await addAttention(await addClient('Status Stale', outletId, coachId), ['CHECKIN_OVERDUE', 80]);
  await addAttention(await addClient('Status Drift', outletId, coachId), ['OFF_TRACK', 60]);
  await addAttention(await addClient('Status New', outletId, coachId), ['NEW_CLIENT', 50]);
  const dueToday = await addClient('Status Today', outletId, coachId);
  await addAttention(dueToday, ['NEW_CLIENT', 50]);
  await addDue(dueToday, outletId, outletDay(0));
  await addClient('Status Calm', outletId, coachId);

  await addClient('100% Effort', outletId, coachId);
  await addClient('under_score', outletId, coachId);
  ids.archived = await addClient('Archived Person', outletId, coachId, 'archived');

  // A second branch of the pilot org, with an overdue client no coach has yet.
  const [branch] = await db
    .insert(s.outlets)
    .values({ orgId, name: 'Second Branch', timezone: 'Asia/Karachi' })
    .returning();
  if (!branch) throw new Error('outlet insert failed');
  ids.branchClient = await addClient('Branch Two Bina', branch.id, null);
  await addDue(ids.branchClient, branch.id, outletDay(-6));

  // A second coach who joined the pilot outlet (COACH only), and a coach in another organization.
  const joined = await addUser('joined@pilot.local', [{ role: 'COACH', orgId, outletId }]);
  ids.joinedClient = await addClient('Joined Coach Client', outletId, joined.coachId);
  await addDue(ids.joinedClient, outletId, outletDay(-2));
  const [otherOrg] = await db.insert(s.organizations).values({ name: 'Other Gym' }).returning();
  if (!otherOrg) throw new Error('org insert failed');
  const [otherOutlet] = await db
    .insert(s.outlets)
    .values({ orgId: otherOrg.id, name: 'Other Branch', timezone: 'Asia/Karachi' })
    .returning();
  if (!otherOutlet) throw new Error('outlet insert failed');
  const other = await addUser('other@other.local', [
    { role: 'COACH', orgId: otherOrg.id, outletId: otherOutlet.id },
    { role: 'ORG_ADMIN', orgId: otherOrg.id },
  ]);
  ids.otherOrgClient = await addClient('Other Org Client', otherOutlet.id, other.coachId);
  await addUser('member@pilot.local', [{ role: 'CLIENT', orgId, outletId }]);
  // Roles with no coach profile: an org admin (org-wide), an outlet manager and front desk.
  await addUser('admin@pilot.local', [{ role: 'ORG_ADMIN', orgId }]);
  await addUser('manager@pilot.local', [{ role: 'OUTLET_ADMIN', orgId, outletId }]);
  await addUser('desk@pilot.local', [{ role: 'FRONT_DESK', orgId, outletId }]);

  app = buildApp({ db, manifest, env: { JWT_ACCESS_SECRET: JWT_SECRET, AI_MODE: 'fallback' } });
  token.pilot = await login('coach@pilot.local');
  token.joined = await login('joined@pilot.local');
  token.otherOrg = await login('other@other.local');
  token.member = await login('member@pilot.local');
  token.admin = await login('admin@pilot.local');
  token.manager = await login('manager@pilot.local');
  token.desk = await login('desk@pilot.local');
});

describe('GET /v1/roster pagination', () => {
  const cases = Object.keys(SORT_VALUE).flatMap((sort) =>
    (['asc', 'desc'] as const).map((dir) => [sort as keyof typeof SORT_VALUE, dir] as const),
  );

  it.each(cases)('sort=%s dir=%s pages through every client once, in order', async (sort, dir) => {
    const pages = await walk(token.pilot, { scope: 'all', sort, dir });
    const rows = pages.flatMap((p) => p.items);
    const expected = await activeOrgClientIds(seeded.orgId);

    expect(expected.length).toBeGreaterThan(2 * PAGE);
    expect(pages.map((p) => p.items.length)).toEqual([PAGE, PAGE, expected.length - 2 * PAGE]);
    expect(pages.at(-1)?.nextCursor).toBeNull();
    expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length);
    expect(rows.map((r) => r.id).sort()).toEqual(expected);
    rows.slice(1).forEach((row, k) => {
      const previous = rows[k];
      if (previous === undefined) throw new Error('missing row');
      expect(inOrder(sort, dir, previous, row), `${previous.name} before ${row.name}`).toBe(true);
    });
  });

  it.each(cases)(
    'sort=%s dir=%s: the paging cursor holds only the sort, direction and row id',
    async (sort, dir) => {
      const pages = await walk(token.pilot, { scope: 'all', sort, dir });
      for (const page of pages.slice(0, -1)) {
        const text = Buffer.from(page.nextCursor ?? '', 'base64url').toString('utf8');
        expect(JSON.parse(text)).toEqual([sort, dir, page.items.at(-1)?.id]);
        for (const row of page.items) expect(text).not.toContain(row.name);
      }
    },
  );

  it('defaults to the status sort, most urgent first', async () => {
    const byDefault = await getPage(token.pilot);
    const explicit = await getPage(token.pilot, { sort: 'status', dir: 'asc' });
    expect(byDefault).toEqual(explicit);
    expect(byDefault.items[0]?.status?.code).toBe('RED_FLAG');
  });

  it('rejects a malformed cursor or one issued for another sort or direction', async () => {
    const first = await getPage(token.pilot, { sort: 'name' });
    const cursor = first.nextCursor ?? '';
    const statusCursor = (await getPage(token.pilot)).nextCursor ?? '';
    for (const params of [
      { sort: 'name', cursor: 'not-a-cursor' },
      { sort: 'weight', cursor },
      { sort: 'name', dir: 'desc', cursor },
      { sort: 'name', cursor: statusCursor },
      { sort: 'status', cursor },
    ]) {
      const res = await roster(token.pilot, params);
      expect(res.status).toBe(422);
      expect(((await res.json()) as { code: string }).code).toBe('INVALID_CURSOR');
    }
    expect((await roster(token.pilot, { sort: 'plan' })).status).toBe(422);
  });

  it('rejects an unknown status filter or scope with 422', async () => {
    expect((await roster(token.pilot, { status: 'late' })).status).toBe(422);
    expect((await roster(token.pilot, { scope: 'everyone' })).status).toBe(422);
  });

  it('runs the same number of queries for one row as for a full page (no N+1)', async () => {
    queryCount = 0;
    expect((await getPage(token.pilot, { q: 'Field Check' })).items).toHaveLength(1);
    const forOne = queryCount;
    queryCount = 0;
    expect((await getPage(token.pilot)).items).toHaveLength(PAGE);
    expect(queryCount).toBe(forOne);
  });
});

describe('GET /v1/roster rows', () => {
  it('returns every row field, metric and date-only', async () => {
    const { items } = await getPage(token.pilot, { q: 'field check' });
    expect(items).toEqual([
      {
        id: ids.field,
        name: 'Field Check',
        goalPreset: 'LOSE',
        status: { code: 'CHECKIN_OVERDUE', needsAttention: true, daysOverdue: 5 },
        lastCheckInOn: '2026-11-17',
        lastAdherence: 4,
        nextDueOn: outletDay(-5),
        weightKg: 78.3,
        weightChangeKg: -1.7,
        plan: { status: 'DRAFT', version: 3 },
      },
    ]);
  });

  it('sends dates as YYYY-MM-DD and never lists archived clients', async () => {
    const rows = await rowsOf(token.pilot, { scope: 'all' });
    for (const row of rows) {
      for (const date of [row.lastCheckInOn, row.nextDueOn]) {
        if (date !== null) expect(date).toMatch(DATE_ONLY);
      }
    }
    expect(rows.some((r) => r.name === 'Archived Person')).toBe(false);
  });
});

describe('GET /v1/roster status', () => {
  const statusNames = async (params: Record<string, string> = {}) =>
    (await getPage(token.pilot, { q: 'Status', ...params })).items.map((r) => r.name);

  it("shows attentionStatus's one reason, with the check-in state live as on Today", async () => {
    const { items } = await getPage(token.pilot, { q: 'Status', sort: 'name' });
    expect(Object.fromEntries(items.map((r) => [r.name, r.status]))).toEqual({
      // A red flag outranks the overdue check-in, which still gives the days.
      'Status Flag': { code: 'RED_FLAG', needsAttention: true, daysOverdue: 3 },
      // No stored reason yet: the overdue check-in counts without waiting for the nightly job.
      'Status Late': { code: 'CHECKIN_OVERDUE', needsAttention: true, daysOverdue: 7 },
      // The stored overdue reason has no due check-in behind it any more.
      'Status Stale': { code: null, needsAttention: false, daysOverdue: null },
      'Status Drift': { code: 'OFF_TRACK', needsAttention: true, daysOverdue: null },
      'Status New': { code: 'NEW_CLIENT', needsAttention: false, daysOverdue: null },
      // Due today weighs more than new (60 against 50).
      'Status Today': { code: 'CHECKIN_DUE', needsAttention: false, daysOverdue: null },
      'Status Calm': { code: null, needsAttention: false, daysOverdue: null },
    });
  });

  it('sends the same status with each client', async () => {
    const { items } = await getPage(token.pilot, { q: 'Status' });
    const seen = await Promise.all(
      items.map(async (row) => {
        const res = await app.request(`/v1/clients/${row.id}`, {
          headers: { authorization: `Bearer ${token.pilot}` },
        });
        expect(res.status).toBe(200);
        return ((await res.json()) as { status: unknown }).status;
      }),
    );
    expect(seen).toEqual(items.map((row) => row.status));
    expect(seen).toHaveLength(7);
  });

  it('sends no status with an archived client, who is not on the list', async () => {
    const res = await app.request(`/v1/clients/${ids.archived}`, {
      headers: { authorization: `Bearer ${token.pilot}` },
    });
    expect(await res.json()).toMatchObject({ status: null });
  });

  it('sorts by status: red flag, overdue, off track, due today, new, then on track', async () => {
    const order = [
      'Status Flag',
      'Status Late',
      'Status Drift',
      'Status Today',
      'Status New',
      'Status Calm',
      'Status Stale',
    ];
    expect(await statusNames()).toEqual(order);
    expect(await statusNames({ dir: 'desc' })).toEqual([...order].reverse());
  });

  it('filters by status and counts every chip for the scope and search', async () => {
    const expected = {
      attention: ['Status Flag', 'Status Late', 'Status Drift', 'Status Today'],
      redFlag: ['Status Flag'],
      overdue: ['Status Late'],
      new: ['Status New'],
      onTrack: ['Status Calm', 'Status Stale'],
    };
    for (const [status, names] of Object.entries(expected)) {
      const page = await getPage(token.pilot, { q: 'Status', status });
      expect(page.items.map((r) => r.name)).toEqual(names);
      // The counts ignore the active chip.
      expect(page.counts).toEqual({
        all: 7,
        attention: 4,
        redFlag: 1,
        overdue: 1,
        new: 1,
        onTrack: 2,
      });
    }
  });

  it('counts the whole scope, not the page, and the counts add up', async () => {
    const pages = await walk(token.pilot, { scope: 'all' });
    const rows = pages.flatMap((p) => p.items);
    const [first] = pages;
    if (first === undefined) throw new Error('no page');
    expect(first.counts.all).toBe(rows.length);
    expect(first.counts.attention).toBe(rows.filter(needsYou).length);
    expect(first.counts.attention + first.counts.new + first.counts.onTrack).toBe(rows.length);
    for (const page of pages) expect(page.counts).toEqual(first.counts);
    const attention = await rowsOf(token.pilot, { scope: 'all', status: 'attention' });
    expect(attention).toHaveLength(first.counts.attention);
  });
});

describe('GET /v1/roster matches Today', () => {
  const cases = [
    ['an admin who coaches, mine', 'pilot', 'mine'],
    ['an admin who coaches, all', 'pilot', 'all'],
    ['an admin with no coach profile', 'admin', 'all'],
    ['an outlet manager', 'manager', 'all'],
    ['front desk', 'desk', 'all'],
    ['a COACH-only coach', 'joined', 'mine'],
  ] as const;

  it.each(cases)('%s: the same red flags and attention clients', async (_, who, scope) => {
    const today = todayResponse.parse(
      await (await request(token[who], `/v1/today?scope=${scope}`)).json(),
    );
    const pages = await walk(token[who], { scope });
    const rows = pages.flatMap((p) => p.items);

    expect(pages[0]?.scope).toBe(scope);
    expect(pages[0]?.counts.redFlag).toBe(today.counts.redFlags);
    // Attention is Today's red-flag and overdue clients, plus off-track ones, which Today doesn't list.
    const todayAttention = new Set(
      [...today.groups.redFlags, ...today.groups.overdue].map((i) => i.clientId),
    );
    const attention = rows.filter((r) => r.status?.needsAttention);
    expect(
      attention
        .filter((r) => r.status?.code !== 'OFF_TRACK')
        .map((r) => r.id)
        .sort(),
    ).toEqual([...todayAttention].sort());
    expect(pages[0]?.counts.attention).toBe(rows.filter(needsYou).length);
    expect(todayAttention.size).toBeGreaterThan(0);
  });
});

describe('GET /v1/roster search', () => {
  it('matches part of a name, ignoring case', async () => {
    const { items } = await getPage(token.pilot, { q: 'bulk 01', sort: 'name' });
    // Bulk 010 is one of the 'Same Name' rows.
    expect(items.map((r) => r.name)).toEqual(
      Array.from({ length: 9 }, (_, k) => `Bulk 01${k + 1}`),
    );
  });

  it('treats % and _ as literal characters', async () => {
    expect((await getPage(token.pilot, { q: '%' })).items.map((r) => r.name)).toEqual([
      '100% Effort',
    ]);
    expect((await getPage(token.pilot, { q: '_' })).items.map((r) => r.name)).toEqual([
      'under_score',
    ]);
  });

  it('pages search results with the same cursor rules', async () => {
    const rows = await rowsOf(token.pilot, { q: 'bulk', sort: 'weight' });
    expect(rows).toHaveLength(BULK - BULK / 10);
    expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length);
  });
});

describe('GET /v1/roster scope and roles', () => {
  const names = (rows: Row[]) => rows.map((r) => r.name);

  it('an admin who coaches: mine by default; all adds the rest of the org and only it', async () => {
    const mine = await walk(token.pilot);
    const all = await walk(token.pilot, { scope: 'all' });
    expect(mine[0]?.scope).toBe('mine');
    expect(all[0]?.scope).toBe('all');
    const mineRows = mine.flatMap((p) => p.items);
    const allRows = all.flatMap((p) => p.items);
    for (const name of ['Joined Coach Client', 'Branch Two Bina']) {
      expect(names(mineRows)).not.toContain(name);
      expect(names(allRows)).toContain(name);
    }
    expect(allRows).toHaveLength(mineRows.length + 2);
    expect(all[0]?.counts.all).toBe((mine[0]?.counts.all ?? 0) + 2);
    expect(names(allRows)).not.toContain('Other Org Client');
  });

  it('an admin with no coach profile: all by default, and mine refused with 403', async () => {
    const admin = await walk(token.admin);
    expect(admin[0]?.scope).toBe('all');
    const ids = admin.flatMap((p) => p.items.map((r) => r.id)).sort();
    expect(ids).toEqual(await activeOrgClientIds(seeded.orgId));

    const refused = await roster(token.admin, { scope: 'mine' });
    expect(refused.status).toBe(403);
    expect(((await refused.json()) as { code: string }).code).toBe('COACH_REQUIRED');
  });

  it('an outlet manager: their outlet with every field, not the other branch or org', async () => {
    const page = await getPage(token.manager, { q: 'field check' });
    expect(page.scope).toBe('all');
    expect(page.items[0]).toMatchObject({
      goalPreset: 'LOSE',
      weightKg: 78.3,
      plan: { version: 3 },
    });
    const rows = await rowsOf(token.manager);
    expect(names(rows)).toContain('Joined Coach Client');
    expect(names(rows)).not.toContain('Branch Two Bina');
    expect(names(rows)).not.toContain('Other Org Client');
  });

  it('a COACH-only coach: their own clients, and all never widens', async () => {
    const mine = await walk(token.joined);
    expect(mine[0]?.scope).toBe('mine');
    expect(mine.flatMap((p) => p.items.map((r) => r.id))).toEqual([ids.joinedClient]);
    const all = await walk(token.joined, { scope: 'all' });
    expect(all[0]?.scope).toBe('all');
    expect(all.flatMap((p) => p.items.map((r) => r.id))).toEqual([ids.joinedClient]);
    expect(all[0]?.counts).toEqual(mine[0]?.counts);
    expect((await getPage(token.joined, { scope: 'all', q: 'Field Check' })).items).toEqual([]);
  });

  it('front desk: check-in fields and status, no goal, weights or plans, and its own counts', async () => {
    const desk = await rowsOf(token.desk, { sort: 'name' });
    const manager = await rowsOf(token.manager, { sort: 'name' });
    expect(desk.map((r) => r.id)).toEqual(manager.map((r) => r.id));
    // Front desk may read check-ins at outlet level, as the manager does; nothing else.
    expect(desk).toEqual(
      manager.map((r) => ({
        ...r,
        goalPreset: null,
        weightKg: null,
        weightChangeKg: null,
        plan: null,
      })),
    );
    expect(manager.some((r) => r.weightKg !== null && r.plan !== null)).toBe(true);
    const raw = await (await roster(token.desk, { q: 'field check' })).text();
    expect(raw).not.toMatch(/"weightKg":\d|"weightChangeKg":-?\d|"goalPreset":"|"plan":\{/);
    // The counts come from what front desk may see, which here is the manager's view.
    expect((await getPage(token.desk)).counts).toEqual((await getPage(token.manager)).counts);
  });

  it('front desk: a sort on a field it may not read orders by id only', async () => {
    for (const sort of ['weight', 'weightChange']) {
      for (const dir of ['asc', 'desc']) {
        const rows = await rowsOf(token.desk, { sort, dir });
        const sortedIds = rows.map((r) => r.id).sort();
        expect(rows.map((r) => r.id)).toEqual(sortedIds);
      }
    }
  });

  it("never lists another organization's clients", async () => {
    const pilotRows = await rowsOf(token.pilot, { scope: 'all' });
    expect(pilotRows.some((r) => r.id === ids.otherOrgClient)).toBe(false);
    const otherRows = await rowsOf(token.otherOrg, { scope: 'all' });
    expect(otherRows.map((r) => r.id)).toEqual([ids.otherOrgClient]);
  });

  it('returns 404 to a user with no roster grant', async () => {
    expect((await roster(token.member)).status).toBe(404);
  });

  it('returns 401 without a session', async () => {
    expect((await app.request('/v1/roster')).status).toBe(401);
  });
});

describe('GET /v1/roster position', () => {
  it.each(['name', 'status'])('sort=%s: answers the page that holds a position', async (sort) => {
    const pages = await walk(token.pilot, { scope: 'all', sort });
    const ids = (page: Page | undefined) => page?.items.map((r) => r.id);
    for (const [position, page] of [
      ['0', pages[0]],
      ['49', pages[0]],
      ['50', pages[1]],
      [String(2 * PAGE + 3), pages[2]],
    ] as const) {
      const got = await getPage(token.pilot, { scope: 'all', sort, position });
      expect(ids(got)).toEqual(ids(page));
      expect(got.nextCursor).toBe(page?.nextCursor);
      expect(got.counts).toEqual(page?.counts);
    }
  });

  it('counts positions inside the status filter and the search', async () => {
    const all = await rowsOf(token.pilot, { scope: 'all', status: 'onTrack' });
    expect(all.length).toBeGreaterThan(PAGE);
    const second = await getPage(token.pilot, { scope: 'all', status: 'onTrack', position: '50' });
    expect(second.items.map((r) => r.id)).toEqual(all.slice(PAGE, 2 * PAGE).map((r) => r.id));
  });

  it('answers no rows for a position past the end', async () => {
    const page = await getPage(token.pilot, { q: 'Status', position: '50' });
    expect(page.items).toEqual([]);
    expect(page.nextCursor).toBeNull();
    expect(page.counts.all).toBe(7);
  });

  it.each([
    ['empty', ''],
    ['whitespace', ' '],
    ['padded', ' 5'],
    ['hex', '0x10'],
    ['exponent', '1e3'],
    ['negative', '-1'],
    ['fraction', '1.5'],
    ['plus sign', '+1'],
    ['words', 'ten'],
    ['beyond a safe integer', '9'.repeat(20)],
  ])('rejects a %s position with 422 on position', async (_name, position) => {
    const res = await roster(token.pilot, { position });
    expect(res.status).toBe(422);
    const body = (await res.json()) as { code: string; detail: string };
    expect(body.code).toBe('VALIDATION_FAILED');
    expect(body.detail).toMatch(/^position: /);
  });

  it('rejects a repeated position', async () => {
    const res = await request(token.pilot, '/v1/roster?position=0&position=50');
    expect(res.status).toBe(422);
    expect(((await res.json()) as { detail: string }).detail).toMatch(/^position: /);
  });

  it('rejects a position sent with a cursor', async () => {
    const first = await getPage(token.pilot);
    const res = await roster(token.pilot, { position: '0', cursor: first.nextCursor ?? '' });
    expect(res.status).toBe(422);
    const body = (await res.json()) as { code: string; detail: string };
    expect(body.code).toBe('VALIDATION_FAILED');
    expect(body.detail).toBe('position: Send a position or a cursor, not both');
  });

  it.each(['asc', 'desc'])(
    'sort=status dir=%s: a position holds the page that has it',
    async (dir) => {
      const pages = await walk(token.pilot, { scope: 'all', sort: 'status', dir });
      const got = await getPage(token.pilot, { scope: 'all', sort: 'status', dir, position: '75' });
      expect(got.items.map((r) => r.id)).toEqual(pages[1]?.items.map((r) => r.id));
    },
  );

  it('dir=desc: a position holds the page that has it', async () => {
    const pages = await walk(token.pilot, { scope: 'all', sort: 'name', dir: 'desc' });
    const got = await getPage(token.pilot, {
      scope: 'all',
      sort: 'name',
      dir: 'desc',
      position: '50',
    });
    expect(got.items.map((r) => r.id)).toEqual(pages[1]?.items.map((r) => r.id));
  });

  it('front desk: a position on sorts it may and may not read leaks no gated field', async () => {
    for (const sort of ['status', 'weight', 'weightChange']) {
      const pages = await walk(token.desk, { scope: 'all', sort });
      const res = await roster(token.desk, { scope: 'all', sort, position: '50' });
      expect(res.status).toBe(200);
      const raw = await res.text();
      expect(raw).not.toMatch(/"weightKg":\d|"weightChangeKg":-?\d|"goalPreset":"|"plan":\{/);
      expect(rosterPage.parse(JSON.parse(raw)).items.map((r) => r.id)).toEqual(
        pages[1]?.items.map((r) => r.id),
      );
    }
  });

  it("another organization's coach gets their own page, never this one's clients", async () => {
    const page = await getPage(token.otherOrg, { scope: 'all', position: '0' });
    expect(page.items.map((r) => r.id)).toEqual([ids.otherOrgClient]);
    expect(page.counts.all).toBe(1);
    const past = await getPage(token.otherOrg, { scope: 'all', position: '50' });
    expect(past.items).toEqual([]);
    const raw = await (await roster(token.otherOrg, { scope: 'all', position: '0' })).text();
    for (const id of (await rowsOf(token.pilot, { scope: 'all' })).map((r) => r.id)) {
      expect(raw).not.toContain(id);
    }
  });

  it('a position never widens the scope: a COACH-only coach gets their own clients', async () => {
    const page = await getPage(token.joined, { scope: 'all', position: '0' });
    expect(page.items.map((r) => r.id)).toEqual([ids.joinedClient]);
    expect((await roster(token.member, { position: '0' })).status).toBe(404);
  });
});

describe('GET /v1/roster keyset', () => {
  it.each(['name', 'status', 'weight'])(
    'sort=%s: a cursor whose row has left the list answers 422',
    async (sort) => {
      const first = await getPage(token.pilot, { sort });
      const last = first.items.at(-1);
      if (last === undefined || first.nextCursor === null) throw new Error('no first page');
      await db.update(s.clients).set({ status: 'archived' }).where(eq(s.clients.id, last.id));
      try {
        const res = await roster(token.pilot, { sort, cursor: first.nextCursor });
        expect(res.status).toBe(422);
        expect(((await res.json()) as { code: string }).code).toBe('INVALID_CURSOR');
      } finally {
        await db.update(s.clients).set({ status: 'active' }).where(eq(s.clients.id, last.id));
      }
      // Back in the list, the same cursor works again.
      expect((await roster(token.pilot, { sort, cursor: first.nextCursor })).status).toBe(200);
    },
  );

  it('a cursor whose row the status filter leaves out answers 422', async () => {
    const first = await getPage(token.pilot, { status: 'onTrack' });
    if (first.nextCursor === null) throw new Error('no first page');
    const res = await roster(token.pilot, { status: 'attention', cursor: first.nextCursor });
    expect(res.status).toBe(422);
  });

  it.each(['name', 'status'])(
    'sort=%s neither repeats nor skips a row when the list changes between pages',
    async (sort) => {
      const before = await rowsOf(token.pilot, { sort });
      const first = await getPage(token.pilot, { sort });
      const [archivedFirst] = first.items;
      if (archivedFirst === undefined || first.nextCursor === null)
        throw new Error('no first page');

      // Remove a row from page 1 and add one that sorts before the cursor (a red flag named
      // AAA, so in both sorts): an offset would now skip one row; the keyset continues right
      // after the last row the client saw.
      await db
        .update(s.clients)
        .set({ status: 'archived' })
        .where(eq(s.clients.id, archivedFirst.id));
      const added = await addClient('AAA Added Later', seeded.outletId, seeded.coachId);
      await addAttention(added, ['RED_FLAG', 100]);
      try {
        expect((await getPage(token.pilot, { sort })).items.map((r) => r.id)).toContain(added);
        const second = await getPage(token.pilot, { sort, cursor: first.nextCursor });
        expect(second.items.map((r) => r.id)).toEqual(
          before.slice(PAGE, 2 * PAGE).map((r) => r.id),
        );
      } finally {
        await db
          .update(s.clients)
          .set({ status: 'active' })
          .where(eq(s.clients.id, archivedFirst.id));
        await db.delete(s.clientAttention).where(eq(s.clientAttention.clientId, added));
        await db.delete(s.coachAssignments).where(eq(s.coachAssignments.clientId, added));
        await db.delete(s.clients).where(eq(s.clients.id, added));
      }
    },
  );
});
