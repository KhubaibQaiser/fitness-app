import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { and, eq, isNull } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { DateTime } from 'luxon';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { schema as s, type Db } from '@gymos/db';
import { attentionStatus } from '../coaching/attention';
import { completeCheckIn } from '../coaching/checkins';
import { refreshAttention, rollCheckIns } from './checkins-roll';
import { runNightly } from './nightly';

const ZONE = 'Asia/Karachi';

const freshDb = async (statements: string[] = []): Promise<Db> => {
  const pglite = drizzle(new PGlite(), {
    schema: s,
    logger: { logQuery: (query) => statements.push(query) },
  });
  await migrate(pglite, {
    migrationsFolder: path.resolve(import.meta.dirname, '../../../db/migrations'),
  });
  return pglite as unknown as Db;
};

const first = <T>(rows: T[]): T => {
  const [row] = rows;
  if (row === undefined) throw new Error('insert returned no row');
  return row;
};

const addOrg = async (db: Db, name: string) => {
  const org = first(await db.insert(s.organizations).values({ name }).returning());
  const outlet = first(
    await db.insert(s.outlets).values({ orgId: org.id, name, timezone: ZONE }).returning(),
  );
  return { orgId: org.id, outletId: outlet.id };
};

const addUser = async (db: Db, name: string): Promise<string> =>
  first(await db.insert(s.users).values({ name }).returning()).id;

const addCoach = async (db: Db, org: { orgId: string; outletId: string }, name: string) => {
  const userId = await addUser(db, name);
  await db
    .insert(s.memberships)
    .values({ userId, role: 'COACH', orgId: org.orgId, outletId: org.outletId });
  const coach = first(await db.insert(s.coaches).values({ userId }).returning());
  return { userId, coachId: coach.id };
};

const addOrgAdmin = async (db: Db, orgId: string, name: string, outletId: string | null = null) => {
  const userId = await addUser(db, name);
  await db.insert(s.memberships).values({ userId, role: 'ORG_ADMIN', orgId, outletId });
  return userId;
};

/** A client with an active goal whose DUE check-in is long overdue; assigned when `coachId` is given. */
const addOverdueClient = async (db: Db, outletId: string, name: string, coachId?: string) => {
  const client = first(
    await db.insert(s.clients).values({ outletId, name, sex: 'F', heightCm: 165 }).returning(),
  );
  if (coachId !== undefined) {
    await db.insert(s.coachAssignments).values({ coachId, clientId: client.id, outletId });
  }
  const goal = first(
    await db
      .insert(s.clientGoals)
      .values({
        clientId: client.id,
        outletId,
        preset: 'LOSE',
        rate: 'STANDARD',
        startDate: '2019-12-01',
        startWeightKg: 80,
        expectedWeeklyDeltaKg: -0.5,
      })
      .returning(),
  );
  const checkIn = first(
    await db
      .insert(s.checkIns)
      .values({
        clientId: client.id,
        outletId,
        goalId: goal.id,
        scheduledFor: '2020-01-01',
        status: 'DUE',
      })
      .returning(),
  );
  return { clientId: client.id, checkInId: checkIn.id };
};

describe('rollCheckIns overdue notices', () => {
  let db: Db;
  const orgs: {
    orgId: string;
    outletId: string;
    coach: { userId: string; coachId: string };
    adminUserId: string;
    frontDeskUserId: string;
    assigned: { clientId: string; checkInId: string };
    unassigned: { clientId: string; checkInId: string };
  }[] = [];

  /** Every overdue notice as `recipient:checkIn:client`, sorted. */
  const sent = async (): Promise<string[]> =>
    (await db.select().from(s.notifications).where(eq(s.notifications.type, 'CHECKIN_OVERDUE')))
      .map(
        (n) => `${n.recipientUserId}:${String(n.payload.checkInId)}:${String(n.payload.clientId)}`,
      )
      .sort();

  const notice = (userId: string, c: { clientId: string; checkInId: string }) =>
    `${userId}:${c.checkInId}:${c.clientId}`;

  beforeAll(async () => {
    db = await freshDb();
    for (const name of ['North', 'South']) {
      const org = await addOrg(db, name);
      const coach = await addCoach(db, org, `${name} coach`);
      const adminUserId = await addOrgAdmin(db, org.orgId, `${name} admin`);
      // An outlet-scoped admin is not org-wide, so it receives none of these notices.
      await addOrgAdmin(db, org.orgId, `${name} outlet admin`, org.outletId);
      // An org-wide member who isn't an admin receives none of these notices either.
      const frontDeskUserId = await addUser(db, `${name} front desk`);
      await db
        .insert(s.memberships)
        .values({ userId: frontDeskUserId, role: 'FRONT_DESK', orgId: org.orgId, outletId: null });
      const assigned = await addOverdueClient(db, org.outletId, `${name} one`, coach.coachId);
      const unassigned = await addOverdueClient(db, org.outletId, `${name} two`);
      orgs.push({ ...org, coach, adminUserId, frontDeskUserId, assigned, unassigned });
    }
  });

  it("an overdue notice reaches only the client's assigned coach, or its own organization's org-wide admins when unassigned", async () => {
    await rollCheckIns(db, ZONE);
    expect(await sent()).toEqual(
      orgs
        .flatMap((o) => [notice(o.coach.userId, o.assigned), notice(o.adminUserId, o.unassigned)])
        .sort(),
    );
    const frontDesk = new Set(orgs.map((o) => o.frontDeskUserId));
    expect((await sent()).filter((n) => frontDesk.has(n.split(':')[0] ?? ''))).toEqual([]);
  });

  it('a second run sends nothing new', async () => {
    const before = await sent();
    await rollCheckIns(db, ZONE);
    expect(await sent()).toEqual(before);
  });

  it('two overlapping runs send each notice once', async () => {
    const north = orgs[0];
    if (north === undefined) throw new Error('fixture missing');
    const before = await sent();
    const late = await addOverdueClient(db, north.outletId, 'North late', north.coach.coachId);
    await Promise.all([rollCheckIns(db, ZONE), rollCheckIns(db, ZONE)]);
    expect(await sent()).toEqual([...before, notice(north.coach.userId, late)].sort());
  });

  it('after a reassignment the new coach gets the notice once and the old coach nothing more', async () => {
    const north = orgs[0];
    if (north === undefined) throw new Error('fixture missing');
    const newCoach = await addCoach(db, north, 'North coach two');
    await db
      .update(s.coachAssignments)
      .set({ unassignedAt: '2026-11-28T00:00:00Z' })
      .where(
        and(
          eq(s.coachAssignments.clientId, north.assigned.clientId),
          isNull(s.coachAssignments.unassignedAt),
        ),
      );
    await db.insert(s.coachAssignments).values({
      coachId: newCoach.coachId,
      clientId: north.assigned.clientId,
      outletId: north.outletId,
    });
    const before = await sent();
    await rollCheckIns(db, ZONE);
    await rollCheckIns(db, ZONE);
    expect(await sent()).toEqual([...before, notice(newCoach.userId, north.assigned)].sort());
  });

  it("a second org-wide admin gets an unassigned client's notice once and the first admin nothing more", async () => {
    const south = orgs[1];
    if (south === undefined) throw new Error('fixture missing');
    const secondAdmin = await addOrgAdmin(db, south.orgId, 'South admin two');
    const before = await sent();
    await rollCheckIns(db, ZONE);
    await rollCheckIns(db, ZONE);
    expect(await sent()).toEqual([...before, notice(secondAdmin, south.unassigned)].sort());
  });
});

describe('rollCheckIns with removed recipients', () => {
  const REMOVED_AT = '2026-11-28T00:00:00Z';
  let db: Db;
  const cases: Record<string, { checkInId: string; expected: string[] }> = {};

  /** Recipients of one check-in's overdue notices, sorted. */
  const recipientsOf = async (checkInId: string): Promise<string[]> =>
    (await db.select().from(s.notifications).where(eq(s.notifications.type, 'CHECKIN_OVERDUE')))
      .filter((n) => n.payload.checkInId === checkInId)
      .map((n) => n.recipientUserId)
      .sort();

  const fixture = (name: string) => {
    const c = cases[name];
    if (c === undefined) throw new Error(`fixture ${name} missing`);
    return c;
  };

  beforeAll(async () => {
    db = await freshDb();
    const elsewhere = await addOrg(db, 'Elsewhere');

    const deletedCoach = await addOrg(db, 'Deleted coach');
    const coachA = await addCoach(db, deletedCoach, 'Coach A');
    const adminA = await addOrgAdmin(db, deletedCoach.orgId, 'Admin A');
    const clientA = await addOverdueClient(db, deletedCoach.outletId, 'Client A', coachA.coachId);
    await db
      .update(s.coaches)
      .set({ deletedAt: REMOVED_AT })
      .where(eq(s.coaches.id, coachA.coachId));
    cases.deletedCoach = {
      checkInId: clientA.checkInId,
      expected: [adminA],
    };

    const deletedCoachUser = await addOrg(db, 'Deleted coach user');
    const coachB = await addCoach(db, deletedCoachUser, 'Coach B');
    const adminB = await addOrgAdmin(db, deletedCoachUser.orgId, 'Admin B');
    const clientB = await addOverdueClient(
      db,
      deletedCoachUser.outletId,
      'Client B',
      coachB.coachId,
    );
    await db.update(s.users).set({ deletedAt: REMOVED_AT }).where(eq(s.users.id, coachB.userId));
    cases.deletedCoachUser = {
      checkInId: clientB.checkInId,
      expected: [adminB],
    };

    const removedAdmins = await addOrg(db, 'Removed admins');
    const liveAdmin = await addOrgAdmin(db, removedAdmins.orgId, 'Live admin');
    const revokedAdmin = await addOrgAdmin(db, removedAdmins.orgId, 'Revoked admin');
    await db
      .update(s.memberships)
      .set({ revokedAt: REMOVED_AT })
      .where(eq(s.memberships.userId, revokedAdmin));
    const deletedAdmin = await addOrgAdmin(db, removedAdmins.orgId, 'Deleted admin');
    await db.update(s.users).set({ deletedAt: REMOVED_AT }).where(eq(s.users.id, deletedAdmin));
    const clientC = await addOverdueClient(db, removedAdmins.outletId, 'Client C');
    cases.removedAdmins = {
      checkInId: clientC.checkInId,
      expected: [liveAdmin],
    };

    // The coach's membership in the client's organization is revoked; a live one elsewhere doesn't count.
    const revokedCoach = await addOrg(db, 'Revoked coach');
    const coachD = await addCoach(db, revokedCoach, 'Coach D');
    await db.insert(s.memberships).values({
      userId: coachD.userId,
      role: 'COACH',
      orgId: elsewhere.orgId,
      outletId: elsewhere.outletId,
    });
    await db
      .update(s.memberships)
      .set({ revokedAt: REMOVED_AT })
      .where(
        and(eq(s.memberships.userId, coachD.userId), eq(s.memberships.orgId, revokedCoach.orgId)),
      );
    const adminD = await addOrgAdmin(db, revokedCoach.orgId, 'Admin D');
    const clientD = await addOverdueClient(db, revokedCoach.outletId, 'Client D', coachD.coachId);
    cases.revokedCoach = {
      checkInId: clientD.checkInId,
      expected: [adminD],
    };

    await rollCheckIns(db, ZONE);
  });

  it("a soft-deleted coach gets nothing, and the client's org-wide admins get the notice", async () => {
    const c = fixture('deletedCoach');
    expect(await recipientsOf(c.checkInId)).toEqual(c.expected);
  });

  it("a coach whose user is soft-deleted gets nothing, and the client's org-wide admins get the notice", async () => {
    const c = fixture('deletedCoachUser');
    expect(await recipientsOf(c.checkInId)).toEqual(c.expected);
  });

  it('only the live org-wide admin gets the notice, not a revoked or soft-deleted admin', async () => {
    const c = fixture('removedAdmins');
    expect(await recipientsOf(c.checkInId)).toEqual(c.expected);
  });

  it("a coach whose membership in the client's organization is revoked gets nothing, and the org-wide admins get the notice", async () => {
    const c = fixture('revokedCoach');
    expect(await recipientsOf(c.checkInId)).toEqual(c.expected);
  });
});

describe('rollCheckIns with nobody to notify', () => {
  it('sends nothing, logs the check-in without client data, and every nightly job succeeds', async () => {
    const db = await freshDb();
    const org = await addOrg(db, 'Empty');
    const { checkInId } = await addOverdueClient(db, org.outletId, 'Lone client');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const results = await runNightly(db, ZONE);
      expect(results).toEqual(
        [
          'checkins-roll',
          'attention-refresh',
          'ranking-refresh',
          'cleanup',
          'intake-drafts-cleanup',
        ].map((job) => ({
          job,
          ok: true,
        })),
      );
      expect(await db.select().from(s.notifications)).toEqual([]);
      expect(warn).toHaveBeenCalledTimes(1);
      const line = String(warn.mock.calls[0]?.[0]);
      expect(line).toContain(checkInId);
      expect(line).not.toContain('Lone client');
    } finally {
      warn.mockRestore();
    }
  });
});

describe('rollCheckIns locks', () => {
  const statements: string[] = [];
  let db: Db;
  let checkInId: string;

  beforeAll(async () => {
    db = await freshDb(statements);
    const org = await addOrg(db, 'Locks');
    ({ checkInId } = await addOverdueClient(db, org.outletId, 'Lock client'));
  });

  it('waits for another roll before it reads anything', async () => {
    statements.length = 0;
    await rollCheckIns(db, ZONE);
    expect(statements[0]).toContain('pg_advisory_xact_lock');
  });

  it('holds the goal, still active, right before it adds a check-in', async () => {
    await db.update(s.checkIns).set({ status: 'SKIPPED' }).where(eq(s.checkIns.id, checkInId));
    statements.length = 0;
    await rollCheckIns(db, ZONE);
    const added = statements.findIndex((q) => q.startsWith('insert into "check_ins"'));
    expect(added).toBeGreaterThan(0);
    expect(statements[added - 1]).toMatch(/from "client_goals" where .*"status" = .* for share$/);
  });
});

describe('rollCheckIns due-today notices (Inbox design 10.2, O260)', () => {
  it("a check-in due today reaches the assigned coach once, with the client's name and its link; a later one does not", async () => {
    const db = await freshDb();
    const org = await addOrg(db, 'Due');
    const coach = await addCoach(db, org, 'Due coach');
    const today = await addOverdueClient(db, org.outletId, 'Due today', coach.coachId);
    const later = await addOverdueClient(db, org.outletId, 'Due later', coach.coachId);
    const day = DateTime.now().setZone(ZONE);
    await db
      .update(s.checkIns)
      .set({ scheduledFor: day.toISODate() ?? '' })
      .where(eq(s.checkIns.id, today.checkInId));
    await db
      .update(s.checkIns)
      .set({ scheduledFor: day.plus({ days: 2 }).toISODate() ?? '' })
      .where(eq(s.checkIns.id, later.checkInId));
    await rollCheckIns(db, ZONE);
    await rollCheckIns(db, ZONE);
    const due = await db
      .select()
      .from(s.notifications)
      .where(eq(s.notifications.type, 'CHECKIN_DUE'));
    expect(due).toHaveLength(1);
    expect(due[0]).toMatchObject({
      recipientUserId: coach.userId,
      priority: 'NORMAL',
      deepLink: `/clients/${today.clientId}/check-in`,
      payload: { checkInId: today.checkInId, clientId: today.clientId, clientName: 'Due today' },
    });
    expect(
      await db.select().from(s.notifications).where(eq(s.notifications.type, 'CHECKIN_OVERDUE')),
    ).toEqual([]);
  });
});

describe('refreshAttention', () => {
  const SINCE = '2026-12-01T00:00:00.000Z';
  const RED_FLAG = { code: 'RED_FLAG', weight: 100, since: SINCE };
  const OFF_TRACK = { code: 'OFF_TRACK', weight: 60, since: SINCE };
  const NEW_CLIENT = { code: 'NEW_CLIENT', weight: 50, since: SINCE };
  const CHECKIN_DUE = { code: 'CHECKIN_DUE', weight: 60, since: SINCE };
  const CHECKIN_OVERDUE = { code: 'CHECKIN_OVERDUE', weight: 80, since: SINCE };
  let db: Db;
  let org: { orgId: string; outletId: string };
  let coach: { userId: string; coachId: string };

  const day = (offset: number): string =>
    DateTime.now().setZone(ZONE).plus({ days: offset }).toFormat('yyyy-MM-dd');

  const addClient = async (
    scheduledFor: string,
    reasons?: { code: string; weight: number; since: string }[],
  ) => {
    const added = await addOverdueClient(db, org.outletId, 'Demo client', coach.coachId);
    await db.update(s.checkIns).set({ scheduledFor }).where(eq(s.checkIns.id, added.checkInId));
    if (reasons) {
      await db.insert(s.clientAttention).values({
        clientId: added.clientId,
        score: Math.max(...reasons.map((r) => r.weight)),
        reasons,
        computedAt: SINCE,
      });
    }
    return added;
  };

  const attentionOf = async (clientId: string) => {
    const [row] = await db
      .select()
      .from(s.clientAttention)
      .where(eq(s.clientAttention.clientId, clientId));
    return row && { score: row.score, codes: row.reasons.map((r) => r.code), reasons: row.reasons };
  };

  beforeAll(async () => {
    db = await freshDb();
    org = await addOrg(db, 'Attention');
    coach = await addCoach(db, org, 'Attention coach');
  });

  it.each([
    {
      name: 'a red flag, due today',
      at: 0,
      had: [RED_FLAG],
      codes: ['RED_FLAG', 'CHECKIN_DUE'],
      score: 100,
    },
    {
      name: 'a red flag, overdue',
      at: -1,
      had: [RED_FLAG],
      codes: ['RED_FLAG', 'CHECKIN_OVERDUE'],
      score: 100,
    },
    {
      name: 'off track, overdue',
      at: -1,
      had: [OFF_TRACK],
      codes: ['OFF_TRACK', 'CHECKIN_OVERDUE'],
      score: 80,
    },
    {
      name: 'a new client, due today',
      at: 0,
      had: [NEW_CLIENT],
      codes: ['NEW_CLIENT', 'CHECKIN_DUE'],
      score: 60,
    },
    {
      name: 'due yesterday, now overdue',
      at: -1,
      had: [RED_FLAG, CHECKIN_DUE],
      codes: ['RED_FLAG', 'CHECKIN_OVERDUE'],
      score: 100,
    },
    {
      name: 'moved from overdue to today',
      at: 0,
      had: [CHECKIN_OVERDUE],
      codes: ['CHECKIN_DUE'],
      score: 60,
    },
    { name: 'no row yet, due today', at: 0, had: undefined, codes: ['CHECKIN_DUE'], score: 60 },
    { name: 'due tomorrow', at: 1, had: [RED_FLAG], codes: ['RED_FLAG'], score: 100 },
  ])('$name: replaces only the check-in reason', async ({ at, had, codes, score }) => {
    const { clientId } = await addClient(day(at), had);
    await refreshAttention(db, ZONE);
    await refreshAttention(db, ZONE);
    expect(await attentionOf(clientId)).toMatchObject({ codes, score });
  });

  it('keeps the red flag as the status Today reads, with its own date', async () => {
    const { clientId } = await addClient(day(0), [RED_FLAG]);
    await refreshAttention(db, ZONE);
    const stored = await attentionOf(clientId);
    expect(attentionStatus(stored?.reasons ?? [])).toEqual({
      needsAttention: true,
      reason: RED_FLAG,
    });
  });

  it('a completed check-in still ends the red flag', async () => {
    const { clientId } = await addClient(day(0), [RED_FLAG]);
    await refreshAttention(db, ZONE);
    const done = await completeCheckIn(db, { ...coach, outletId: org.outletId }, clientId, {
      vitals: { weightKg: 80 },
      adherenceRating: 4,
    });
    expect(done).toMatchObject({ ok: true });
    await refreshAttention(db, ZONE);
    expect((await attentionOf(clientId))?.codes).toEqual([]);
  });

  it('a client with two due check-ins gets one reason, from the earliest', async () => {
    const { clientId } = await addClient(day(-2), [RED_FLAG]);
    const goal = first(
      await db
        .insert(s.clientGoals)
        .values({
          clientId,
          outletId: org.outletId,
          preset: 'LOSE',
          rate: 'STANDARD',
          startDate: '2019-12-01',
          startWeightKg: 80,
          expectedWeeklyDeltaKg: -0.5,
          status: 'ABANDONED',
        })
        .returning(),
    );
    await db.insert(s.checkIns).values({
      clientId,
      outletId: org.outletId,
      goalId: goal.id,
      scheduledFor: day(0),
      status: 'DUE',
    });
    await refreshAttention(db, ZONE);
    expect(await attentionOf(clientId)).toMatchObject({
      codes: ['RED_FLAG', 'CHECKIN_OVERDUE'],
      score: 100,
    });
  });
});
