import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { and, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it } from 'vitest';
import { newId, nowIso, schema as s, type Db } from '@gymos/db';
import { loginWithPassword } from './login';
import { hashPassword } from './password';
import { NoLiveAccountError, resolvePrincipal } from './principal';

const migrationsFolder = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../db/migrations',
);

let db: Db;
/** Every statement the test database runs, counted by drizzle's own logger. */
let queries = 0;
const org = { admin: '', coach: '' };
const outlet = { admin: '', coach: '' };

const addOrg = async (name: string) => {
  const [row] = await db.insert(s.organizations).values({ name }).returning();
  if (!row) throw new Error('org insert failed');
  const [branch] = await db
    .insert(s.outlets)
    .values({ orgId: row.id, name: `${name} Branch`, timezone: 'Asia/Karachi' })
    .returning();
  if (!branch) throw new Error('outlet insert failed');
  return { orgId: row.id, outletId: branch.id };
};

type Membership = { role: 'COACH' | 'ORG_ADMIN'; orgId: string; outletId?: string };

/** A user whose memberships are inserted in the given order. */
const addUser = async (email: string, memberships: Membership[]) => {
  const [user] = await db.insert(s.users).values({ email, name: email }).returning();
  if (!user) throw new Error('user insert failed');
  for (const m of memberships) await db.insert(s.memberships).values({ userId: user.id, ...m });
  return user.id;
};

beforeAll(async () => {
  const pglite = drizzle(new PGlite(), {
    schema: s,
    logger: {
      logQuery: () => {
        queries += 1;
      },
    },
  });
  await migrate(pglite, { migrationsFolder });
  db = pglite as unknown as Db;
  const a = await addOrg('Admin Org');
  const c = await addOrg('Coach Org');
  org.admin = a.orgId;
  outlet.admin = a.outletId;
  org.coach = c.orgId;
  outlet.coach = c.outletId;
});

describe('resolvePrincipal scope', () => {
  it('is org-wide only when its organization is the one holding the admin membership', async () => {
    const admin: Membership = { role: 'ORG_ADMIN', orgId: org.admin };
    const coach: Membership = { role: 'COACH', orgId: org.coach, outletId: outlet.coach };
    const users = [
      await addUser('admin-first@two.local', [admin, coach]),
      await addUser('coach-first@two.local', [coach, admin]),
    ];
    for (const userId of users) {
      const principal = await resolvePrincipal(db, userId);
      expect(principal.actor.scope.orgId).toBe(principal.orgId);
      expect(principal.actor.scope.orgWide).toBe(principal.orgId === org.admin);
    }
  });

  it("carries the name of the principal's own organization, and no other", async () => {
    const admin: Membership = { role: 'ORG_ADMIN', orgId: org.admin };
    const coach: Membership = { role: 'COACH', orgId: org.coach, outletId: outlet.coach };
    const names = { [org.admin]: 'Admin Org', [org.coach]: 'Coach Org' };
    const users = [
      await addUser('only-coach@name.local', [coach]),
      await addUser('only-admin@name.local', [admin]),
      await addUser('admin-first@name.local', [admin, coach]),
      await addUser('coach-first@name.local', [coach, admin]),
    ];
    for (const userId of users) {
      const principal = await resolvePrincipal(db, userId);
      expect(principal.orgName).toBe(names[principal.orgId]);
    }
    expect((await resolvePrincipal(db, users[0] ?? '')).orgName).toBe('Coach Org');
    expect((await resolvePrincipal(db, users[1] ?? '')).orgName).toBe('Admin Org');
  });

  it('reads the name in the memberships query, not in one of its own', async () => {
    const userId = await addUser('count@name.local', [
      { role: 'COACH', orgId: org.coach, outletId: outlet.coach },
    ]);
    queries = 0;
    const principal = await resolvePrincipal(db, userId);
    expect(principal.orgName).toBe('Coach Org');
    // The user, the memberships (with the organization joined) and the coach lookup: three, as before
    // the name was added. This runs on every signed-in request.
    expect(queries).toBe(3);
  });

  it('fails loudly, without a name, when the joined query returns no row', async () => {
    const userId = await addUser('none@name.local', []);
    await expect(resolvePrincipal(db, userId)).rejects.toThrow(
      `memberships, or their organization, missing for user ${userId}`,
    );
  });

  it('is org-wide in a single organization with an admin membership', async () => {
    const userId = await addUser('admin-coach@one.local', [
      { role: 'COACH', orgId: org.admin, outletId: outlet.admin },
      { role: 'ORG_ADMIN', orgId: org.admin },
    ]);
    const principal = await resolvePrincipal(db, userId);
    expect(principal.orgId).toBe(org.admin);
    expect(principal.actor.scope).toMatchObject({ orgId: org.admin, orgWide: true });
  });
});

const addCoach = async (userId: string) => {
  const [coach] = await db.insert(s.coaches).values({ userId }).returning();
  if (!coach) throw new Error('coach insert failed');
  return coach.id;
};

const addAssignedClient = async (coachId: string, outletId: string) => {
  const [client] = await db
    .insert(s.clients)
    .values({ outletId, name: 'Assigned Client', sex: 'M' })
    .returning();
  if (!client) throw new Error('client insert failed');
  await db.insert(s.coachAssignments).values({ coachId, clientId: client.id, outletId });
  return client.id;
};

const addTwoGymCoach = async (email: string) => {
  const userId = await addUser(email, [
    { role: 'ORG_ADMIN', orgId: org.admin },
    { role: 'COACH', orgId: org.admin, outletId: outlet.admin },
    { role: 'COACH', orgId: org.coach, outletId: outlet.coach },
  ]);
  const coachId = await addCoach(userId);
  return {
    userId,
    adminClient: await addAssignedClient(coachId, outlet.admin),
    coachClient: await addAssignedClient(coachId, outlet.coach),
  };
};

const endMembership = (userId: string, orgId: string) =>
  db
    .update(s.memberships)
    .set({ revokedAt: nowIso() })
    .where(and(eq(s.memberships.userId, userId), eq(s.memberships.orgId, orgId)));

const deleteOrg = (orgId: string) =>
  db.update(s.organizations).set({ deletedAt: nowIso() }).where(eq(s.organizations.id, orgId));

describe('resolvePrincipal for one organization', () => {
  it('reads the roles, outlets and assignments of the organization it is given', async () => {
    const { userId, adminClient, coachClient } = await addTwoGymCoach('both@one-gym.local');

    const inAdmin = await resolvePrincipal(db, userId, org.admin);
    expect(inAdmin).toMatchObject({
      orgId: org.admin,
      orgName: 'Admin Org',
      outletId: outlet.admin,
    });
    expect([...inAdmin.actor.roles].sort()).toEqual(['COACH', 'ORG_ADMIN']);
    expect(inAdmin.actor.scope).toEqual({
      userId,
      orgId: org.admin,
      orgWide: true,
      outletIds: [outlet.admin],
      assignedClientIds: [adminClient],
    });

    const inCoach = await resolvePrincipal(db, userId, org.coach);
    expect(inCoach).toMatchObject({
      orgId: org.coach,
      orgName: 'Coach Org',
      outletId: outlet.coach,
    });
    expect(inCoach.actor.roles).toEqual(['COACH']);
    expect(inCoach.actor.scope).toEqual({
      userId,
      orgId: org.coach,
      orgWide: false,
      outletIds: [outlet.coach],
      assignedClientIds: [coachClient],
    });
  });

  it('keeps to one organization when none is given', async () => {
    const { userId, adminClient, coachClient } = await addTwoGymCoach('none-given@one-gym.local');
    const principal = await resolvePrincipal(db, userId);
    const own =
      principal.orgId === org.admin
        ? { outletId: outlet.admin, client: adminClient, roles: ['COACH', 'ORG_ADMIN'] }
        : { outletId: outlet.coach, client: coachClient, roles: ['COACH'] };
    expect(principal.outletId).toBe(own.outletId);
    expect([...principal.actor.roles].sort()).toEqual(own.roles);
    expect(principal.actor.scope.outletIds).toEqual([own.outletId]);
    expect(principal.actor.scope.assignedClientIds).toEqual([own.client]);
  });

  it('opens the organization joined first, then the lower membership id', async () => {
    const early = '2026-01-01T00:00:00Z';
    const late = '2026-02-01T00:00:00Z';
    const [low, high] = [newId(), newId()].sort();
    const inAdmin = { orgId: org.admin, outletId: outlet.admin };
    const inCoach = { orgId: org.coach, outletId: outlet.coach };
    for (const { email, rows, opens } of [
      {
        email: 'older-last@order.local',
        rows: [
          { ...inAdmin, createdAt: late },
          { ...inCoach, createdAt: early },
        ],
        opens: org.coach,
      },
      {
        email: 'same-time@order.local',
        rows: [
          { ...inAdmin, createdAt: early, id: high },
          { ...inCoach, createdAt: early, id: low },
        ],
        opens: org.coach,
      },
    ]) {
      const userId = await addUser(email, []);
      for (const row of rows) {
        await db.insert(s.memberships).values({ userId, role: 'COACH', ...row });
      }
      expect((await resolvePrincipal(db, userId)).orgId, email).toBe(opens);
    }
  });

  it('picks the oldest outlet: by membership, then by assignment, then in the organization', async () => {
    const gym = await addOrg('Many Outlets Org');
    const addOutlet = async (createdAt: string) => {
      const [row] = await db
        .insert(s.outlets)
        .values({ orgId: gym.orgId, name: 'Extra Branch', timezone: 'Asia/Karachi', createdAt })
        .returning();
      if (!row) throw new Error('outlet insert failed');
      return row.id;
    };
    const newer = await addOutlet('2026-02-01T00:00:00Z');
    const oldest = await addOutlet('2026-01-01T00:00:00Z');

    const member = await addUser('member@outlets.local', []);
    for (const [outletId, createdAt] of [
      [oldest, '2026-04-01T00:00:00Z'],
      [newer, '2026-03-01T00:00:00Z'],
    ] as const) {
      await db
        .insert(s.memberships)
        .values({ userId: member, role: 'COACH', orgId: gym.orgId, outletId, createdAt });
    }
    expect((await resolvePrincipal(db, member)).outletId).toBe(newer);

    const admin = await addUser('admin@outlets.local', [{ role: 'ORG_ADMIN', orgId: gym.orgId }]);
    expect((await resolvePrincipal(db, admin)).outletId).toBe(oldest);

    const coachId = await addCoach(admin);
    for (const [outletId, assignedAt] of [
      [oldest, '2026-04-01T00:00:00Z'],
      [newer, '2026-03-01T00:00:00Z'],
    ] as const) {
      const clientId = await addAssignedClient(coachId, outletId);
      await db
        .update(s.coachAssignments)
        .set({ assignedAt })
        .where(eq(s.coachAssignments.clientId, clientId));
    }
    expect((await resolvePrincipal(db, admin)).outletId).toBe(newer);
  });

  it('leaves out an organization whose membership has ended', async () => {
    const { userId, coachClient } = await addTwoGymCoach('ended@one-gym.local');
    await endMembership(userId, org.admin);

    await expect(resolvePrincipal(db, userId, org.admin)).rejects.toThrow(NoLiveAccountError);
    const principal = await resolvePrincipal(db, userId);
    expect(principal.orgId).toBe(org.coach);
    expect(principal.actor.scope.outletIds).toEqual([outlet.coach]);
    expect(principal.actor.scope.assignedClientIds).toEqual([coachClient]);
  });

  it('leaves out a deleted organization', async () => {
    const closed = await addOrg('Closed Org');
    const both = await addUser('closed-and-open@one-gym.local', [
      { role: 'ORG_ADMIN', orgId: closed.orgId },
      { role: 'COACH', orgId: org.coach, outletId: outlet.coach },
    ]);
    const only = await addUser('closed-only@one-gym.local', [
      { role: 'ORG_ADMIN', orgId: closed.orgId },
    ]);
    await deleteOrg(closed.orgId);

    await expect(resolvePrincipal(db, both, closed.orgId)).rejects.toThrow(NoLiveAccountError);
    await expect(resolvePrincipal(db, only)).rejects.toThrow(NoLiveAccountError);
    const principal = await resolvePrincipal(db, both);
    expect(principal.orgId).toBe(org.coach);
    expect(principal.actor.roles).toEqual(['COACH']);
  });

  it('refuses an organization the user never belonged to', async () => {
    const userId = await addUser('outsider@one-gym.local', [
      { role: 'COACH', orgId: org.coach, outletId: outlet.coach },
    ]);
    await expect(resolvePrincipal(db, userId, org.admin)).rejects.toThrow(NoLiveAccountError);
  });

  it('changes nothing for a coach in one organization, and takes four queries as before', async () => {
    const founder = await addUser('founder@one-gym.local', [
      { role: 'COACH', orgId: org.admin, outletId: outlet.admin },
      { role: 'ORG_ADMIN', orgId: org.admin },
    ]);
    const joined = await addUser('joined@one-gym.local', [
      { role: 'COACH', orgId: org.coach, outletId: outlet.coach },
    ]);
    for (const { userId, orgId, outletId, roles, orgWide } of [
      {
        userId: founder,
        orgId: org.admin,
        outletId: outlet.admin,
        roles: ['COACH', 'ORG_ADMIN'],
        orgWide: true,
      },
      {
        userId: joined,
        orgId: org.coach,
        outletId: outlet.coach,
        roles: ['COACH'],
        orgWide: false,
      },
    ]) {
      const coachId = await addCoach(userId);
      const clients = [
        await addAssignedClient(coachId, outletId),
        await addAssignedClient(coachId, outletId),
      ];
      for (const given of [undefined, orgId]) {
        queries = 0;
        const principal = await resolvePrincipal(db, userId, given);
        expect(queries).toBe(4);
        expect(principal).toMatchObject({ userId, coachId, orgId, outletId });
        expect(principal.actor.roles).toEqual(roles);
        expect(principal.actor.scope).toEqual({
          userId,
          orgId,
          orgWide,
          outletIds: [outletId],
          assignedClientIds: clients,
        });
      }
    }
  });
});

describe('loginWithPassword', () => {
  it('refuses an account whose only organization is deleted, and opens no session', async () => {
    const closed = await addOrg('Closed Login Org');
    const userId = await addUser('closed@login.local', [
      { role: 'COACH', orgId: closed.orgId, outletId: closed.outletId },
    ]);
    const password = 'closed-login-test-password';
    await db
      .update(s.users)
      .set({ passwordHash: await hashPassword(password) })
      .where(eq(s.users.id, userId));
    expect((await loginWithPassword(db, 'closed@login.local', password)).ok).toBe(true);
    await db.delete(s.sessions).where(eq(s.sessions.userId, userId));

    await deleteOrg(closed.orgId);
    expect(await loginWithPassword(db, 'closed@login.local', password)).toEqual({
      ok: false,
      error: { reason: 'INVALID_CREDENTIALS' },
    });
    expect(await db.select().from(s.sessions).where(eq(s.sessions.userId, userId))).toEqual([]);
  });
});
