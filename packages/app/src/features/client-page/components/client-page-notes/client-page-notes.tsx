'use client';

import { Text } from 'tamagui';
import type { CoachNote } from '@gymos/contracts';
import { GdIcon } from '@gymos/ui';
import { GdOutOfDate } from '../../../../glass-deck/gd-out-of-date/gd-out-of-date';
import type { OutOfDate } from '../../../../glass-deck/gd-out-of-date/use-out-of-date';
import { GdWellSection } from '../../../../glass-deck/gd-well-section/gd-well-section';
import { dateWords } from '../../client-page-view';
import { ClientPageNoteBody } from './components/client-page-note-body';

export type NotesState = {
  items: readonly CoachNote[];
  pending: boolean;
  failed: boolean;
  retry: () => void;
  outOfDate: OutOfDate;
};

/**
 * History's side (design 5.10): the notes well, a dated rail of every note, newest first, or "No notes yet.";
 * then "Add note", which opens the sheet (5.12). While the notes load their lines breathe; a failed load says so
 * with Try again (not drawn, open point 7).
 */
export const ClientPageNotes = ({
  notes,
  today,
  onAdd,
}: {
  notes: NotesState;
  today: string;
  onAdd: () => void;
}) => (
  <GdWellSection icon="note" title="Notes" action={<GdOutOfDate {...notes.outOfDate} />}>
    {notes.pending ? (
      <p className="sk nsk" aria-label="Loading notes">
        <i />
        <i />
      </p>
    ) : notes.failed ? (
      <Text render="p" className="none">
        Couldn&apos;t load the notes.{' '}
        <button type="button" className="lnk" onClick={notes.retry}>
          Try again
        </button>
      </Text>
    ) : notes.items.length === 0 ? (
      <Text render="p" className="none">
        No notes yet.
      </Text>
    ) : (
      <ol className="tl">
        {notes.items.map((n) => (
          <li key={n.id}>
            <time dateTime={n.createdAt}>{dateWords(n.createdAt.slice(0, 10), today)}</time>
            <ClientPageNoteBody body={n.body} />
          </li>
        ))}
      </ol>
    )}
    <button type="button" className="addn" onClick={onAdd}>
      <GdIcon name="plus" use="addNote" color="currentColor" />
      Add note
    </button>
  </GdWellSection>
);
