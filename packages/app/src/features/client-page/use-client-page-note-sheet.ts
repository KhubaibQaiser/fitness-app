'use client';

import { useEffect, useRef, useState, type ClipboardEvent } from 'react';
import { useCreateNote } from '../../api';
import { NOTE_MAX, noteMarkdown } from './client-page-note';

/** The rich text tools (shared 9.26) and the editing command each runs. */
export const NOTE_TOOLS = [
  { id: 'bold', name: 'Bold', command: 'bold' },
  { id: 'italic', name: 'Italic', command: 'italic' },
  { id: 'ul', name: 'Bulleted list', command: 'insertUnorderedList' },
  { id: 'ol', name: 'Numbered list', command: 'insertOrderedList' },
] as const;
export type NoteToolId = (typeof NOTE_TOOLS)[number]['id'];
type Pressed = Record<NoteToolId, boolean>;
const NONE: Pressed = { bold: false, italic: false, ul: false, ol: false };

export const NOTE_EMPTY = 'Write the note before saving.';
export const NOTE_TOO_LONG = 'The note is too long. Shorten it, then save.';
/** Not drawn (open point 7): the sheet stays open with the note as typed, and Save note tries again. */
export const NOTE_FAILED = "Couldn't save the note. Check your connection, then save again.";

/**
 * `document.execCommand` is the prototype's own technique for the web's `contenteditable` (design 15); the
 * platform has no replacement for it yet, and no rich text package is added (open point 2).
 */
const run = (command: string, value?: string) =>
  // eslint-disable-next-line @typescript-eslint/no-deprecated -- the only editing API contenteditable has (see above).
  document.execCommand(command, false, value);
const stateOf = (area: HTMLElement | null): Pressed => {
  if (area === null || document.activeElement !== area) return NONE;
  const on = (command: string) =>
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- pairs with `execCommand` above.
    document.queryCommandState(command);
  return {
    bold: on('bold'),
    italic: on('italic'),
    ul: on('insertUnorderedList'),
    ol: on('insertOrderedList'),
  };
};

/**
 * The Add note sheet (design 5.12, shared 9.26): open and close, the tools' pressed state following the caret,
 * paste as plain text, the empty and too-long checks, and the save. A failed save keeps the sheet open with the
 * note as typed and says so in the error line; Save note tries again.
 */
export const useClientPageNoteSheet = (clientId: string, onSay: (words: string) => void) => {
  const create = useCreateNote(clientId);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [pressed, setPressed] = useState<Pressed>(NONE);
  const area = useRef<HTMLElement | null>(null);
  // The sheet focuses the area 60 ms after opening (5.12).
  const focusArea = useRef({ focus: () => area.current?.focus({ preventScroll: true }) });

  useEffect(() => {
    if (!open) return undefined;
    const sync = () => setPressed(stateOf(area.current));
    document.addEventListener('selectionchange', sync);
    return () => document.removeEventListener('selectionchange', sync);
  }, [open]);

  return {
    open,
    error,
    saving: create.isPending,
    pressed,
    area,
    focusArea,
    show: () => {
      create.reset();
      setError('');
      setPressed(NONE);
      setOpen(true);
      onSay('Add note.');
    },
    // A save in flight finishes first, so its answer is never lost.
    close: () => {
      if (!create.isPending) setOpen(false);
    },
    onInput: () => {
      if (error !== '') setError('');
    },
    onTool: (id: NoteToolId) => {
      const tool = NOTE_TOOLS.find((t) => t.id === id);
      if (tool === undefined || area.current === null) return;
      area.current.focus({ preventScroll: true });
      run(tool.command);
      setPressed(stateOf(area.current));
      if (error !== '') setError('');
    },
    // A paste is plain text (shared 9.26).
    onPaste: (e: ClipboardEvent<HTMLElement>) => {
      e.preventDefault();
      run('insertText', e.clipboardData.getData('text/plain'));
    },
    save: () => {
      const el = area.current;
      if (el === null || create.isPending) return;
      const body = noteMarkdown(el);
      const problem = body === '' ? NOTE_EMPTY : body.length > NOTE_MAX ? NOTE_TOO_LONG : '';
      if (problem !== '') {
        setError(problem);
        el.focus({ preventScroll: true });
        return;
      }
      create.mutate(body, {
        onSuccess: () => {
          setOpen(false);
          onSay('Note saved.');
        },
        onError: () => {
          setError(NOTE_FAILED);
          el.focus({ preventScroll: true });
        },
      });
    },
  };
};

export type NoteSheetModel = ReturnType<typeof useClientPageNoteSheet>;
