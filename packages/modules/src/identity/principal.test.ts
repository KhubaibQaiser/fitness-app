import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema as s, type Db } from '@gymos/db';
import { resolvePrincipal } from './principal';

const migrationsFolder = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../db/migrations',
);

let db: Db;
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
  const pglite = drizzle(new PGlite(), { schema: s });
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
