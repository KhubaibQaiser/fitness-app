import { and, desc, eq, isNull } from 'drizzle-orm';
import { schema as s, type Db, type MarkSaved } from '@gymos/db';

export const listNotes = async (db: Db, clientId: string, limit = 100) =>
  db
    .select()
    .from(s.coachNotes)
    .where(and(eq(s.coachNotes.clientId, clientId), isNull(s.coachNotes.deletedAt)))
    .orderBy(desc(s.coachNotes.createdAt))
    .limit(limit);

export const createNote = async (
  db: Db,
  principal: { coachId: string; outletId: string },
  clientId: string,
  body: string,
  markSaved?: MarkSaved,
) =>
  db.transaction(async (tx) => {
    const [note] = await tx
      .insert(s.coachNotes)
      .values({ clientId, outletId: principal.outletId, coachId: principal.coachId, body })
      .returning();
    if (!note) throw new Error('note insert failed');
    await markSaved?.(tx);
    return note;
  });
