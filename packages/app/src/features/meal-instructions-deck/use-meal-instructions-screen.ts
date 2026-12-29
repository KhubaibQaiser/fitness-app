'use client';

import { onlineManager } from '@tanstack/react-query';
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { useWindowDimensions } from 'react-native';
import type { TamaguiElement } from 'tamagui';
import { useSafeAreaInsets } from '@gymos/platform';
import { toast, useReducedMotion, type GdGoPhase } from '@gymos/ui';
import { useMealInstructions, useSaveMealInstructions } from '../../api';
import type { FailedSave } from '../../api/failed-save';
import { gdPageNoteBox } from '../../glass-deck/gd-page-note-box';
import { useGdContentStart } from '../../glass-deck/use-gd-sidebar-compact';
import {
  counterWords,
  INSTRUCTIONS_MAX,
  isSameText,
  limitWords,
  NOTHING_TO_SAVE,
  saveFailure,
  saveFailureLog,
  versionWords,
  wordCount,
  type SaveFailure,
} from './meal-instructions-copy';
import { useMealInstructionsEditor } from './use-meal-instructions-editor';
import { useMealInstructionsLeave } from './use-meal-instructions-leave';
import type { MealKept } from './use-meal-instructions-visit';

const CHECK_MS = 1100;
const CHECK_REDUCED_MS = 200;

export type MealChip = 'saving' | 'failed' | 'unsure' | 'dirty' | 'saved' | null;
const FAILED_SAVE: FailedSave = {
  place: { name: 'instructions', href: '/settings/meal-planner' },
  words: {
    failed: "The instructions weren't saved.",
    unsure: 'The instructions may not be saved.',
    saved: 'Saved',
  },
  isRepeatSafe: true,
};
type Shown = { version: number; html: string };
type Saved = { changed: boolean; numbers: boolean };
type Outcome =
  | { kind: 'none' }
  | { kind: 'saving' }
  | { kind: 'saved'; saved: Saved }
  | { kind: 'failed'; failure: SaveFailure };

const NONE: Outcome = { kind: 'none' };
const MODE_WORDS = {
  loading: 'Loading your instructions.',
  error: 'Could not load your instructions.',
} as const;

export type MealVisit = { kept: MealKept; latest: RefObject<MealKept> };

export const useMealInstructionsScreen = ({ kept, latest }: MealVisit) => {
  const { draft } = kept;
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const start = useGdContentStart();
  const reduced = useReducedMotion();
  const query = useMealInstructions();
  const save = useSaveMealInstructions(FAILED_SAVE);
  const [outcome, setOutcome] = useState<Outcome>(NONE);
  const [check, setCheck] = useState(false);
  const [said, setSaid] = useState('Meal naming instructions.');
  const primary = useRef<TamaguiElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const [unanswered, setUnanswered] = useState(kept.unanswered);
  const [chosen, setChosen] = useState(draft !== null);

  const [shown, setShown] = useState<Shown | null>(null);
  const [first, setFirst] = useState('');

  const current = query.data?.instructions ?? null;
  const currentVersion = current?.version ?? 0;
  const loaded = query.data !== undefined;
  const stopped =
    query.fetchStatus !== 'fetching' && (query.isError || query.fetchStatus === 'paused');
  const mode = shown !== null ? 'ok' : stopped ? 'error' : 'loading';

  useLayoutEffect(() => {
    if (!loaded || shown !== null) return;
    const html = current?.richText ?? '';
    setFirst(draft?.html ?? html);
    setShown(draft === null ? { version: currentVersion, html } : { ...draft, html: draft.saved });
  }, [loaded, shown, current, currentVersion, draft]);

  const field = useMealInstructionsEditor({
    saved: shown?.html ?? null,
    draft,
    bad: (words) => limitWords(wordCount(words)) !== '',
    onEdit: () => {
      setChosen(true);
      setOutcome(NONE);
    },
  });
  const saving = outcome.kind === 'saving';
  const leave = useMealInstructionsLeave({
    dirty: field.dirty,
    unsure: unanswered.some((lost) => isSameText(lost.text, field.html)),
    saving,
    failed: outcome.kind === 'failed',
    onDiscard: () => {
      latest.current = { draft: null, unanswered };
    },
  });
  const { html, base, dirty } = field;
  useEffect(() => {
    if (base === null || shown === null) return;
    const keep = dirty || (chosen && unanswered.length > 0);
    latest.current = {
      draft: keep ? { version: shown.version, saved: base, html } : null,
      unanswered,
    };
  }, [html, base, dirty, chosen, unanswered, shown, latest]);
  const newer = shown !== null && currentVersion > shown.version && !saving;
  const stored = current?.richText ?? '';
  const own = [html, ...unanswered.map((lost) => lost.text)].find((text) =>
    isSameText(text, stored),
  );
  const failure = outcome.kind === 'failed' ? outcome.failure : null;
  const mine = dirty || failure !== null || unanswered.some((lost) => isSameText(lost.text, html));
  const theirs = newer && mine && own === undefined;

  useEffect(() => {
    if (!newer || theirs || !field.ready) return;
    const found = unanswered.some((lost) => isSameText(lost.text, stored));
    const keeps = mine || (chosen && found);
    if (keeps) field.accept(own ?? stored);
    else field.fill(stored);
    if (found) setUnanswered((texts) => texts.filter((lost) => !isSameText(lost.text, stored)));
    if (keeps && own === html) {
      setOutcome({ kind: 'saved', saved: { changed: true, numbers: false } });
      setSaid('Saved.');
    } else if (keeps && outcome.kind === 'saved') setOutcome(NONE);
    setShown({ version: currentVersion, html: stored });
  });

  const desktop = width >= 1024;
  const { ready, focusQuietly } = field;
  useEffect(() => {
    if (ready && desktop) focusQuietly();
  }, [ready]);

  useEffect(() => {
    if (!check) return undefined;
    const timer = setTimeout(() => setCheck(false), reduced ? CHECK_REDUCED_MS : CHECK_MS);
    return () => clearTimeout(timer);
  }, [check, reduced]);

  const { editor } = field;
  useEffect(() => {
    if (failure === null) return;
    if (failure.refused) editor.current?.focus();
    else if (primary.current instanceof HTMLElement)
      primary.current.querySelector<HTMLElement>('[role=button]')?.focus();
  }, [failure, editor]);

  const n = wordCount(field.words);
  const limit = limitWords(n);

  const failed = (error: unknown, text: string, sent: boolean) => {
    const before = unanswered.find((lost) => isSameText(lost.text, text))?.failure ?? null;
    const next = saveFailure(error, { sent, before });
    console.error('[meal-instructions.save] failed', saveFailureLog(error));
    setSaid('');
    setOutcome({ kind: 'failed', failure: next });
    if (next.unsure) setUnanswered((lost) => [{ text, failure: next }, ...lost]);
  };

  const onSave = () => {
    if (!field.ready || saving) return;
    if (limit !== '') {
      field.focus();
      setSaid(limit);
      return;
    }
    if (!field.dirty && failure === null && unanswered.length === 0) {
      toast(NOTHING_TO_SAVE);
      return;
    }
    if (!onlineManager.isOnline()) {
      failed(new TypeError('offline'), field.html, false);
      return;
    }
    const sent = field.html;
    setChosen(true);
    setOutcome({ kind: 'saving' });
    setSaid('Saving');
    save.mutate(sent, {
      onSuccess: ({ instructions }) => {
        field.accept(sent);
        setShown({ version: instructions.version, html: instructions.richText });
        if (instructions.richText !== '' && instructions.richText !== sent)
          field.fill(instructions.richText);
        setOutcome({
          kind: 'saved',
          saved: {
            changed: instructions.changed || unanswered.length > 0,
            numbers: instructions.numericClaimWarning,
          },
        });
        setUnanswered((texts) => texts.filter((lost) => !isSameText(lost.text, sent)));
        setCheck(true);
        setSaid('Saved.');
      },
      onError: (error) => failed(error, sent, true),
    });
  };

  const settled = field.dirty ? 'dirty' : outcome.kind === 'saved' ? 'saved' : null;
  const chip: MealChip = saving
    ? 'saving'
    : failure !== null
      ? failure.unsure
        ? 'unsure'
        : 'failed'
      : settled;
  const phase: GdGoPhase = saving ? 'waiting' : check ? 'success' : 'idle';
  return {
    mode,
    first,
    field,
    leave,
    reduced,
    desktop,
    noteBox: gdPageNoteBox(desktop ? start : null, insets.bottom),
    who: mode === 'ok' && shown !== null ? versionWords(shown.version) : '',
    chip,
    newer: theirs,
    counter: counterWords(n),
    full: n >= INSTRUCTIONS_MAX,
    limit,
    saving,
    saved: outcome.kind === 'saved' ? outcome.saved : null,
    failure,
    phase,
    primary,
    title,
    onSave,
    retry: () => {
      title.current?.focus();
      void query.refetch();
    },
    say: mode === 'ok' ? said : MODE_WORDS[mode],
  };
};

export type MealInstructionsModel = ReturnType<typeof useMealInstructionsScreen>;
