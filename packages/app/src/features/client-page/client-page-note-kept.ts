import { hashKey } from '@tanstack/react-query';
import type { FailedSave } from '../../api/failed-save';
import { createKeptValues, type KeptPlace } from '../shell/kept-values';
import { noteText } from './client-page-note';

type Wordings = ReadonlyMap<string, { key: string; line?: string | undefined }>;
type Note = {
  entry: string;
  html: string;
  writtenAt: string;
  key: string;
  sentAs: Wordings;
  known?: ReadonlySet<string> | undefined;
  unsure?: string | undefined;
};
type Listed = { id: string; body: string; createdAt: string };
export type SentNote = { at: KeptPlace | undefined; typed: Note };

export const keptNotes = createKeptValues<Note[]>();
export const notesStillOut = new Set<string>();
export const notesRefused = new Set<string>();
const savedHere = new Set<string>();

export const keepNote = (at: KeptPlace, note: Note): void => {
  const others = (keptNotes.read(at) ?? []).filter((n) => n.entry !== note.entry);
  keptNotes.keep(
    at,
    [...others, note].sort((a, b) => a.writtenAt.localeCompare(b.writtenAt)),
  );
};

const isListed = ({ html, writtenAt, known }: Note, rows: readonly Listed[]): boolean =>
  rows.some((row) => {
    if (savedHere.has(row.id)) return false;
    if (noteText(row.body) !== noteText(html)) return false;
    const stored = Date.parse(row.createdAt);
    const written = Date.parse(writtenAt);
    return stored === written || (known !== undefined && !known.has(row.id) && stored < written);
  });

export const forgetListedNotes = (at: KeptPlace, rows: readonly Listed[]): void => {
  for (const note of keptNotes.read(at) ?? [])
    if (!notesStillOut.has(note.entry) && isListed(note, rows)) forgetNote(at, note.entry);
};

export const oldestUnsavedNote = (at: KeptPlace, aside: Set<string>): Note | undefined =>
  keptNotes.read(at)?.find((n) => !notesStillOut.has(n.entry) && !aside.has(n.entry));

const forgetNote = (at: KeptPlace, entry: string): void => {
  const notes = keptNotes.read(at);
  if (notes === undefined) return;
  const rest = notes.filter((n) => n.entry !== entry);
  if (rest.length === 0) keptNotes.forget(at, notes);
  else keptNotes.keep(at, rest);
};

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
    return hashKey(['note', clientId, sent.typed.entry]);
  },
});

export const noteAnswered = ({ at, typed }: SentNote, isSaved: boolean, savedId?: string): void => {
  if (savedId !== undefined) savedHere.add(savedId);
  notesStillOut.delete(typed.entry);
  if (isSaved && at !== undefined) forgetNote(at, typed.entry);
};
