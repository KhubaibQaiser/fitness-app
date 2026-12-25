import { and, desc, eq, getTableColumns, isNull, sql } from 'drizzle-orm';
import { schema as s, type Db, type MarkSaved } from '@gymos/db';
import { notAheadOfServer } from './date-limits';

const { writtenAt: writtenAtColumn, createdAt, ...columns } = getTableColumns(s.coachNotes);

export const noteTime = sql<string>`coalesce(${writtenAtColumn}, ${createdAt})`;

const shownNote = { ...columns, createdAt: noteTime };

export const listNotes = async (db: Db, clientId: string, limit = 100) =>
  db
    .select(shownNote)
    .from(s.coachNotes)
    .where(and(eq(s.coachNotes.clientId, clientId), isNull(s.coachNotes.deletedAt)))
    .orderBy(desc(noteTime), desc(createdAt), desc(s.coachNotes.id))
    .limit(limit);

export const createNote = async (
  db: Db,
  principal: { coachId: string; outletId: string },
  clientId: string,
  body: string,
  markSaved?: MarkSaved,
  writtenAt?: string,
) =>
  db.transaction(async (tx) => {
    const [note] = await tx
      .insert(s.coachNotes)
      .values({
        clientId,
        outletId: principal.outletId,
        coachId: principal.coachId,
        body,
        ...(writtenAt === undefined ? {} : { writtenAt: notAheadOfServer(writtenAt) }),
      })
      .returning(shownNote);
    if (!note) throw new Error('note insert failed');
    await markSaved?.(tx);
    return note;
  });
