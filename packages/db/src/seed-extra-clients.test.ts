import { PGlite } from '@electric-sql/pglite';
import { count, eq, ne } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { describe, expect, it } from 'vitest';
import { type Db } from './client';
import * as s from './schema';
import { seed } from './seed';

const freshDb = async (): Promise<Db> => {
  const pglite = drizzle(new PGlite(), { schema: s });
  await migrate(pglite, { migrationsFolder: './migrations' });
  return pglite as unknown as Db;
};

describe('seed extraClients', () => {
  it('adds the asked number of clients beside the demo client, in mixed states', async () => {
    const db = await freshDb();
    const seeded = await seed(db, { extraClients: 30 });

    const extras = await db
      .select({ id: s.clients.id, name: s.clients.name })
      .from(s.clients)
      .where(ne(s.clients.id, seeded.demoClientId));
    expect(extras).toHaveLength(30);
    expect(new Set(extras.map((c) => c.name)).size).toBe(30);

    // Every client is on the pilot coach's roster.
    const [assigned] = await db
      .select({ n: count() })
      .from(s.coachAssignments)
      .where(eq(s.coachAssignments.coachId, seeded.coachId));
    expect(assigned?.n).toBe(31);

    // Every tenth is brand new: no goal, no weigh-ins. The rest have both.
    const goals = await db
      .select({ clientId: s.clientGoals.clientId })
      .from(s.clientGoals)
      .where(ne(s.clientGoals.clientId, seeded.demoClientId));
    expect(goals).toHaveLength(27);
    const weighed = await db
      .selectDistinct({ clientId: s.vitals.clientId })
      .from(s.vitals)
      .where(ne(s.vitals.clientId, seeded.demoClientId));
    expect(weighed).toHaveLength(27);

    // A third of those with a goal have a check-in due today: 9 extras and the demo client.
    const due = await db
      .select({ clientId: s.checkIns.clientId })
      .from(s.checkIns)
      .where(eq(s.checkIns.status, 'DUE'));
    expect(due).toHaveLength(10);

    // The roster reads each client's status from its attention reasons.
    const attention = await db
      .select({ reasons: s.clientAttention.reasons })
      .from(s.clientAttention)
      .where(ne(s.clientAttention.clientId, seeded.demoClientId));
    const codes = attention.flatMap((row) => row.reasons.map((reason) => reason.code));
    const tally = (code: string) => codes.filter((c) => c === code).length;
    expect(tally('NEW_CLIENT')).toBe(3);
    expect(tally('CHECKIN_DUE')).toBe(9);
    expect(tally('OFF_TRACK')).toBe(4);
  });

  it('refuses a count that is not a whole number of zero or more', async () => {
    const db = await freshDb();
    await expect(seed(db, { extraClients: -1 })).rejects.toThrow(/extraClients/);
    await expect(seed(db, { extraClients: 1.5 })).rejects.toThrow(/extraClients/);
    // Refused before anything is written, so the database can still be seeded.
    await expect(seed(db)).resolves.toBeDefined();
  });
});
