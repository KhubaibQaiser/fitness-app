'use client';

import { GdWellSection } from '../../glass-deck/gd-well-section';
import { ClientPageNoteBody } from './client-page-note-body';
import type { NotesState } from './client-page-notes';
import { dateWords } from './client-page-view';

/**
 * Overview's last note (design 5.7): the newest note under "Last note, {date}". No notes, no well; nothing
 * while they load; a failed load says so with Try again (not drawn, open point 7).
 */
export const ClientPageLastNote = ({
  notes,
  today,
  rise,
}: {
  notes: NotesState;
  today: string;
  rise: boolean;
}) => {
  const n = notes.items[0];
  if (notes.failed)
    return (
      <GdWellSection icon="note" title="Last note" className={rise ? 'rise' : undefined}>
        <p className="none">
          Couldn&apos;t load the notes.{' '}
          <button type="button" className="lnk" onClick={notes.retry}>
            Try again
          </button>
        </p>
      </GdWellSection>
    );
  if (notes.pending || n === undefined) return null;
  return (
    <GdWellSection
      icon="note"
      title={`Last note, ${dateWords(n.createdAt.slice(0, 10), today, true)}`}
      className={rise ? 'rise' : undefined}
    >
      <ClientPageNoteBody body={n.body} first />
    </GdWellSection>
  );
};
