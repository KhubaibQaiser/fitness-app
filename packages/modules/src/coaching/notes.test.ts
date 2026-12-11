import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema as s, seed, type Db, type SeedResult } from '@gymos/db';
import { createNote, listNotes } from './notes';

const migrationsFolder = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../db/migrations',
);

let db: Db;
let seeded: SeedResult;

beforeAll(async () => {
  const pglite = drizzle(new PGlite(), { schema: s });
  await migrate(pglite, { migrationsFolder });
  db = pglite as unknown as Db;
  seeded = await seed(db);
});

describe('listNotes', () => {
  it('does not list a soft-deleted note', async () => {
    const [client] = await db
      .insert(s.clients)
      .values({ outletId: seeded.outletId, name: 'Notes client', sex: 'F' })
      .returning();
    if (!client) throw new Error('client insert failed');
    const principal = { coachId: seeded.coachId, outletId: seeded.outletId };
    const kept = await createNote(db, principal, client.id, 'kept');
    const gone = await createNote(db, principal, client.id, 'gone');
    await db
      .update(s.coachNotes)
      .set({ deletedAt: new Date().toISOString() })
      .where(eq(s.coachNotes.id, gone.id));
    expect((await listNotes(db, client.id)).map((n) => n.id)).toEqual([kept.id]);
  });
});
