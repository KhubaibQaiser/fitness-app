import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { and, eq, isNull } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { schema as s, type Db } from '@gymos/db';
import { rollCheckIns } from './checkins-roll';
import { runNightly } from './nightly';

const ZONE = 'Asia/Karachi';

const freshDb = async (): Promise<Db> => {
  const pglite = drizzle(new PGlite(), { schema: s });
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
  const client = first(await db.insert(s.clients).values({ outletId, name, sex: 'F' }).returning());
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
      const assigned = await addOverdueClient(db, org.outletId, `${name} one`, coach.coachId);
      const unassigned = await addOverdueClient(db, org.outletId, `${name} two`);
      orgs.push({ ...org, coach, adminUserId, assigned, unassigned });
    }
  });

  it("an overdue notice reaches only the client's assigned coach, or its own organization's org-wide admins when unassigned", async () => {
    await rollCheckIns(db, ZONE);
    expect(await sent()).toEqual(
      orgs
        .flatMap((o) => [notice(o.coach.userId, o.assigned), notice(o.adminUserId, o.unassigned)])
        .sort(),
    );
  });

  it('a second run sends nothing new', async () => {
    const before = await sent();
    await rollCheckIns(db, ZONE);
    expect(await sent()).toEqual(before);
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

describe('rollCheckIns with nobody to notify', () => {
  it('sends nothing, logs the check-in without client data, and every nightly job succeeds', async () => {
    const db = await freshDb();
    const org = await addOrg(db, 'Empty');
    const { checkInId } = await addOverdueClient(db, org.outletId, 'Lone client');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const results = await runNightly(db, ZONE);
      expect(results).toEqual(
        ['checkins-roll', 'attention-refresh', 'ranking-refresh', 'cleanup'].map((job) => ({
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
