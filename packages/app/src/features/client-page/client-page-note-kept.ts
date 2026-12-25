import type { FailedSave } from '../../api/failed-save';
import { createKeptValues, type KeptPlace } from '../shell/kept-values';

type Note = { entry: string; html: string };
export type SentNote = { at: KeptPlace | undefined; typed: Note };

export const keptNotes = createKeptValues<Note>();
export const notesStillOut = new Set<string>();

const isSentNote = (sent: unknown): sent is SentNote =>
  typeof sent === 'object' && sent !== null && 'at' in sent && 'typed' in sent;

export const noteFailedSave = (clientId: string): FailedSave => ({
  place: { name: 'client', href: `/clients/${clientId}` },
  words: {
    failed: "The note wasn't saved.",
    unsure: 'The note may not be saved.',
    saved: 'Note saved.',
  },
  isRepeatSafe: false,
  changeOf: (sent) => {
    if (!isSentNote(sent)) throw new Error('A note was sent without its entry');
    return sent.typed.entry;
  },
});

export const noteAnswered = ({ at, typed }: SentNote, isSaved: boolean): void => {
  notesStillOut.delete(typed.entry);
  if (isSaved && at !== undefined) keptNotes.forget(at, typed);
};
