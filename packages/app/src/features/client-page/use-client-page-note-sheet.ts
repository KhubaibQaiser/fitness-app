'use client';

import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type KeyboardEvent,
} from 'react';
import { useCreateNote } from '../../api';
import {
  blockedInput,
  blockedKey,
  fitPaste,
  isRefusedNote,
  NOTE_MAX,
  noteFailure,
  noteMarkdown,
} from './client-page-note';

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
export const NOTE_PASTE_FAILED = "Couldn't paste that. Try a shorter piece of text.";
export const NOTE_FAILED = "Couldn't save the note. Check your connection, then save again.";
export const NOTE_REFUSED = 'Use only http, https or mailto links, and no HTML. Then save.';

/**
 * `document.execCommand` is the prototype's own technique for the web's `contenteditable` (design 15); the
 * platform has no replacement for it yet, and no rich text package is added (open point 2).
 */
const run = (command: string, value?: string) =>
  // eslint-disable-next-line @typescript-eslint/no-deprecated -- the only editing API contenteditable has (see above).
  document.execCommand(command, false, value);
/** The fallback when `insertText` is refused: a text node at the selection inside the area. */
const insertNode = (area: HTMLElement, text: string): boolean => {
  const sel = window.getSelection();
  if (sel === null || sel.rangeCount === 0) return false;
  const r = sel.getRangeAt(0);
  if (!area.contains(r.commonAncestorContainer)) return false;
  const node = document.createTextNode(text);
  r.deleteContents();
  r.insertNode(node);
  r.setStartAfter(node);
  r.collapse(true);
  sel.removeAllRanges();
  sel.addRange(r);
  return true;
};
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

const refuseInput = (e: InputEvent) => {
  if (blockedInput(e.inputType)) e.preventDefault();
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

  // React's onBeforeInput is not the browser's, so the native one is attached as the area mounts (the same
  // function every time, so a repeat attach adds nothing). It refuses the formatting the toolbar does not offer.
  const bindArea = (el: HTMLElement | null) => {
    area.current = el;
    el?.addEventListener('beforeinput', refuseInput);
  };

  return {
    open,
    error,
    saving: create.isPending,
    pressed,
    area,
    bindArea,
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
    // A paste is plain text (shared 9.26), cut to what still fits under the limit.
    onPaste: (e: ClipboardEvent<HTMLElement>) => {
      e.preventDefault();
      const el = area.current;
      if (el === null) return;
      const selected = window.getSelection()?.toString().length ?? 0;
      const used = Math.max(0, noteMarkdown(el).length - selected);
      const { text, cut } = fitPaste(e.clipboardData.getData('text/plain'), used);
      if (text !== '' && !run('insertText', text) && !insertNode(el, text)) {
        console.error('[notes.create] paste refused', {
          operation: 'paste note text',
          length: text.length,
        });
        setError(NOTE_PASTE_FAILED);
        return;
      }
      setError(cut ? NOTE_TOO_LONG : '');
    },
    // A drop never puts HTML or an image in the note: only its plain text goes in, like a paste.
    onDrop: (e: DragEvent<HTMLElement>) => {
      e.preventDefault();
      const el = area.current;
      const dropped = e.dataTransfer.getData('text/plain');
      if (el === null || dropped === '') return;
      el.focus({ preventScroll: true });
      const used = noteMarkdown(el).length;
      const { text, cut } = fitPaste(dropped, used);
      if (text !== '' && !run('insertText', text) && !insertNode(el, text)) {
        setError(NOTE_PASTE_FAILED);
        return;
      }
      setError(cut ? NOTE_TOO_LONG : '');
    },
    // Shortcuts for formatting the toolbar does not offer do nothing; Bold and Italic keep working.
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      if (blockedKey(e)) e.preventDefault();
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
        onError: (err) => {
          console.error('[notes.create] failed', noteFailure(clientId, err));
          setError(isRefusedNote(err) ? NOTE_REFUSED : NOTE_FAILED);
          el.focus({ preventScroll: true });
        },
      });
    },
  };
};

export type NoteSheetModel = ReturnType<typeof useClientPageNoteSheet>;
