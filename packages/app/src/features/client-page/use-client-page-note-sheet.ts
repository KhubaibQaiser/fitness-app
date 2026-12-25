'use client';

import { onlineManager } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState } from 'react';
import type {
  EnrichedTextInputInstance,
  OnChangeSelectionEvent,
  OnChangeStateEvent,
  OnLinkDetected,
} from 'react-native-enriched-html';
import type { TamaguiElement } from 'tamagui';
import { ApiError, uuid } from '@gymos/contracts';
import { useClientNotes, useCreateNote, useMe } from '../../api';
import { isAlreadySaved } from '../../api/lost-save';
import { useSayFailedSave } from '../shell/say-failed-save';
import { isRefusal, mayBeSaved } from '../task-form/task-form-unanswered';
import {
  editorNoteHtml,
  linkProblem,
  NOTE_MAX,
  noteFailure,
  noteFailureWords,
  noteText,
  saysMayBeSaved,
} from './client-page-note';
import {
  forgetListedNotes,
  keepNote,
  keptNotes,
  noteAnswered,
  noteFailedSave,
  notesRefused,
  notesStillOut,
  oldestUnsavedNote,
} from './client-page-note-kept';

/** The rich text tools (shared 9.26, plus Link by the owner's ruling of 2026-12-11). */
export const NOTE_TOOLS = [
  { id: 'bold', name: 'Bold' },
  { id: 'italic', name: 'Italic' },
  { id: 'ul', name: 'Bulleted list' },
  { id: 'ol', name: 'Numbered list' },
  { id: 'link', name: 'Link' },
] as const;
export type NoteToolId = (typeof NOTE_TOOLS)[number]['id'];
type Pressed = Record<NoteToolId, boolean>;
const NONE: Pressed = { bold: false, italic: false, ul: false, ol: false, link: false };

export const NOTE_EMPTY = 'Write the note before saving.';
export const NOTE_TOO_LONG = 'The note is too long. Shorten it, then save.';

type Range = { start: number; end: number; text: string };
/** The link form: the range it applies to, the address as typed, and whether a link is being edited. */
type LinkForm = { range: Range; address: string; problem: string; editing: boolean };
const NO_RANGE: Range = { start: 0, end: 0, text: '' };

const isSameText = (a: string, b: string): boolean => a.replace(/\s/g, '') === b.replace(/\s/g, '');

/**
 * The Add note sheet (design 5.12, shared 9.26) on the react-native-enriched-html editor: open and close, the
 * tools' pressed state following the caret, the link form (add, edit, remove, the full address shown), the empty
 * and too-long checks, and the save. A failed save keeps the sheet open with the note as typed and says so in the
 * error line; Save note tries again. Paste is the library's (DOMPurify on web); the API cleans every save.
 */
export const useClientPageNoteSheet = (clientId: string, onSay: (words: string) => void) => {
  const me = useMe();
  const create = useCreateNote(clientId, noteFailedSave(clientId), noteAnswered);
  const listed = useClientNotes(clientId).data?.items;
  const say = useSayFailedSave();
  const isAway = useRef(false);
  const aside = useRef(new Set<string>());
  const [first, setFirst] = useState('');
  const entry = useRef('');
  const writtenAt = useRef<string | undefined>(undefined);
  const known = useRef<ReadonlySet<string> | undefined>(undefined);
  const unsure = useRef<string | undefined>(undefined);
  const sentAs = useRef<Parameters<typeof keepNote>[1]['sentAs']>(new Map());
  const stays = useRef({ words: '', line: '' });
  const [open, setOpen] = useState(false);
  const [dimmed, setDimmed] = useState(false);
  const [error, setError] = useState('');
  const [pressed, setPressed] = useState<Pressed>(NONE);
  const [form, setForm] = useState<LinkForm | null>(null);
  const editor = useRef<EnrichedTextInputInstance | null>(null);
  const text = useRef('');
  const selection = useRef<Range>(NO_RANGE);
  const link = useRef<Range & { url: string }>({ ...NO_RANGE, url: '' });
  // The sheet focuses the editor 60 ms after opening (5.12).
  const focusArea = useRef({ focus: () => editor.current?.focus() });
  const id = useId();
  const area = useRef<TamaguiElement | null>(null);
  const bad = error !== '';
  // The library's editable element takes no props of its own, so it is named and described here (9.26); a
  // ProseMirror update keeps attributes it did not set.
  const label = () => {
    const root = area.current;
    const el =
      root instanceof HTMLElement ? root.querySelector<HTMLElement>('[contenteditable]') : null;
    if (el === null) return;
    el.setAttribute('role', 'textbox');
    el.setAttribute('aria-multiline', 'true');
    el.setAttribute('aria-required', 'true');
    el.setAttribute('aria-labelledby', `${id}-l`);
    el.setAttribute('aria-describedby', `${id}-e`);
    if (bad) el.setAttribute('aria-invalid', 'true');
    else el.removeAttribute('aria-invalid');
  };
  useEffect(label);

  const closeForm = () => {
    setForm(null);
    editor.current?.focus();
  };

  const keptAt =
    me.data === undefined ? undefined : { coachId: me.data.userId, place: `/clients/${clientId}` };

  useEffect(() => {
    isAway.current = false;
    return () => {
      isAway.current = true;
      setOpen(false);
    };
  }, []);

  const start = (fromDimmed: boolean) => {
    create.reset();
    if (keptAt !== undefined && listed !== undefined) forgetListedNotes(keptAt, listed);
    const before = keptAt === undefined ? undefined : oldestUnsavedNote(keptAt, aside.current);
    if (before === undefined) aside.current.clear();
    entry.current = before?.entry ?? uuid();
    writtenAt.current = before?.writtenAt;
    known.current = before?.known;
    unsure.current = before?.unsure;
    sentAs.current = before?.sentAs ?? new Map();
    const html = before?.html ?? '';
    setFirst(html);
    setError(before?.unsure ?? '');
    setPressed(NONE);
    setForm(null);
    text.current = noteText(html);
    stays.current = { words: text.current, line: before?.unsure ?? '' };
    setDimmed(fromDimmed);
    setOpen(true);
    onSay('Add note.');
  };

  return {
    open,
    dimmed,
    error,
    saving: create.isPending,
    first,
    pressed,
    form,
    editor,
    focusArea,
    id,
    area,
    show: () => start(false),
    showFromMenu: () => start(true),
    // A save in flight finishes first, so its answer is never lost.
    close: () => {
      if (create.isPending) return;
      const isUnsure =
        keptAt !== undefined &&
        keptNotes
          .read(keptAt)
          ?.some((note) => note.entry === entry.current && note.unsure !== undefined);
      if (notesRefused.has(entry.current) || isUnsure) aside.current.add(entry.current);
      setOpen(false);
    },
    onChangeText: (e: { nativeEvent: { value: string } }) => {
      text.current = e.nativeEvent.value;
      const earlier = [...sentAs.current].find(([body]) =>
        isSameText(noteText(body), text.current),
      );
      const kept = isSameText(text.current, stays.current.words)
        ? stays.current.line
        : (earlier?.[1].line ?? '');
      setError(text.current.length > NOTE_MAX ? NOTE_TOO_LONG : kept);
    },
    onChangeState: (e: { nativeEvent: OnChangeStateEvent }) => {
      label();
      const s = e.nativeEvent;
      setPressed({
        bold: s.bold.isActive,
        italic: s.italic.isActive,
        ul: s.unorderedList.isActive,
        ol: s.orderedList.isActive,
        link: s.link.isActive,
      });
    },
    onChangeSelection: (e: { nativeEvent: OnChangeSelectionEvent }) => {
      const { start, end, text: t } = e.nativeEvent;
      selection.current = { start, end, text: t };
    },
    onLinkDetected: (e: OnLinkDetected) => {
      link.current = e;
    },
    onTool: (id: NoteToolId) => {
      const ed = editor.current;
      if (ed === null) return;
      if (id === 'bold') ed.toggleBold();
      else if (id === 'italic') ed.toggleItalic();
      else if (id === 'ul') ed.toggleUnorderedList();
      else if (id === 'ol') ed.toggleOrderedList();
      else if (form !== null) closeForm();
      else {
        const l = link.current;
        const editing = l.url !== '';
        setForm({
          range: editing ? l : selection.current,
          address: editing ? l.url : '',
          problem: '',
          editing,
        });
      }
    },
    onAddress: (address: string) => {
      if (form !== null) setForm({ ...form, address, problem: '' });
    },
    // The address is checked here for the coach; the API checks it again on save.
    saveLink: () => {
      if (form === null || editor.current === null) return;
      const problem = linkProblem(form.address);
      if (problem !== '') {
        setForm({ ...form, problem });
        return;
      }
      const { start, end, text: label } = form.range;
      editor.current.setLink(start, end, label === '' ? form.address : label, form.address);
      closeForm();
    },
    removeLink: () => {
      if (form === null || editor.current === null) return;
      editor.current.removeLink(form.range.start, form.range.end);
      closeForm();
    },
    cancelLink: closeForm,
    save: () => {
      const ed = editor.current;
      if (ed === null || create.isPending) return;
      if (text.current.trim() === '') {
        setError(NOTE_EMPTY);
        ed.focus();
        return;
      }
      const wasOnline = onlineManager.isOnline();
      const at = keptAt;
      if (writtenAt.current === undefined) {
        writtenAt.current = new Date().toISOString();
        known.current = listed === undefined ? undefined : new Set(listed.map((note) => note.id));
      }
      const written = writtenAt.current;
      const failed = (err: unknown, sent: boolean) => {
        console.error('[notes.create] failed', noteFailure(clientId, err));
        setOpen(true);
        const line = noteFailureWords(err, sent, error);
        stays.current = { words: text.current, line };
        setError(line);
        ed.focus();
      };
      const writing = entry.current;
      ed.getHTML().then(
        (html) => {
          const body = editorNoteHtml(html);
          if (body.length > NOTE_MAX) {
            setError(NOTE_TOO_LONG);
            ed.focus();
            return;
          }
          const before = sentAs.current.get(body);
          const key = before?.key ?? uuid();
          sentAs.current = new Map(sentAs.current).set(body, { key, line: before?.line });
          const sent = {
            at,
            typed: {
              entry: writing,
              html: body,
              writtenAt: written,
              key,
              sentAs: sentAs.current,
              known: known.current,
              unsure: unsure.current,
            },
          };
          if (at !== undefined) keepNote(at, sent.typed);
          notesStillOut.add(sent.typed.entry);
          notesRefused.delete(sent.typed.entry);
          setFirst(body);
          const landed = () => {
            if (entry.current === writing) setOpen(false);
            onSay('Note saved.');
          };
          void create.mutateAsync(sent).then(landed, (err: unknown) => {
            if (isAlreadySaved(err)) {
              landed();
              return;
            }
            if (isRefusal(err)) notesRefused.add(writing);
            const line = noteFailureWords(err, wasOnline, sent.typed.unsure);
            const kept = { ...sent.typed };
            const answered = new Map(kept.sentAs);
            if (saysMayBeSaved(line) && mayBeSaved(err, wasOnline)) {
              kept.unsure = line;
              answered.set(kept.html, { key: kept.key, line });
            }
            if (err instanceof ApiError && isRefusal(err)) answered.delete(kept.html);
            kept.sentAs = answered;
            if (at !== undefined && keptNotes.read(at)?.some((note) => note.entry === writing))
              keepNote(at, kept);
            if (entry.current === writing) {
              unsure.current = kept.unsure;
              sentAs.current = kept.sentAs;
            }
            if (isAway.current) return;
            if (entry.current === writing) failed(err, wasOnline);
            else say({ ...noteFailedSave(clientId), wasOnline }, sent, err);
          });
        },
        (err: unknown) => failed(err, false),
      );
    },
  };
};

export type NoteSheetModel = ReturnType<typeof useClientPageNoteSheet>;
