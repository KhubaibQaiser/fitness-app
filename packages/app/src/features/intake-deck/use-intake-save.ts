'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { ApiError, type IntakeDraft, type IntakeDraftInput } from '@gymos/contracts';
import { intakeDraftTimeout, meQueryOptions, qk } from '../../api';
import { getSessionPresence } from '../shell/session-presence';
import {
  intakeDiscardOptions,
  intakeSavedDraft,
  intakeSaveOptions,
  type IntakeSaveVars,
} from './intake-save-options';
import type { IntakeHold, IntakeVisit } from './use-intake-visit';

export type IntakeSaveState = 'none' | 'saving' | 'saved' | 'failed';

const failureWords = (error: unknown): string =>
  error instanceof ApiError && error.code === 'DRAFT_TOO_LARGE'
    ? error.title
    : 'The draft was not saved. Everything you entered is still here.';

const textOf = (input: IntakeDraftInput | null) => (input === null ? null : JSON.stringify(input));

type DiscardDone = (error: Error | null, onScreen: boolean) => void;
type DiscardVars = { done: DiscardDone; signal: AbortSignal };

type Live = {
  hold: IntakeHold;
  input: IntakeDraftInput | null;
  sendOnLeaving: (input: IntakeDraftInput) => void;
  ending: () => void;
  forgetLostSave: () => void;
  end: () => void;
};

export const useIntakeSave = (
  { coachId, resumeId, isWaiting, onSaved, onHold, onEnding, onLeft }: IntakeVisit,
  current: IntakeDraftInput | null,
  blank: IntakeDraftInput | null,
  onGone: (onScreen: boolean) => void,
) => {
  const queryClient = useQueryClient();
  const scope = useId();
  const [draft] = useState(() => intakeSavedDraft(resumeId));
  const [saved, setSaved] = useState<string | null>(null);
  const [sending, setSending] = useState<string | null>(null);
  const [isGone, setIsGone] = useState(false);
  const [isInDoubt, setIsInDoubt] = useState(false);
  const away = useRef(false);
  const closing = useRef(false);
  const endsWhenSaved = useRef(false);
  const unsettled = useRef(new Set<IntakeDraftInput>());
  const didLastSave = useRef(false);
  const live = useRef<Live | null>(null);
  const [keeping, setKeeping] = useState<{ done: (isKept: boolean) => void } | null>(null);

  const isSameCoach = () => queryClient.getQueryData(meQueryOptions().queryKey)?.userId === coachId;
  const options = intakeSaveOptions(queryClient, draft, scope, isSameCoach);
  const setEnding = (isEnding: boolean) => {
    endsWhenSaved.current = isEnding;
    onEnding(isEnding);
  };
  const isBackOnDraft = () =>
    !away.current && new URLSearchParams(window.location.search).get('draft') === draft.id;
  const savesInQueue = () => queryClient.isMutating({ mutationKey: options.mutationKey });

  const mutation = useMutation({
    ...options,
    onSuccess: (made: IntakeDraft, { input }: IntakeSaveVars) => {
      if (!isSameCoach()) return;
      options.onSuccess(made);
      setSaved(textOf(input));
      setIsInDoubt(false);
      const isStaying = !away.current && !closing.current && !endsWhenSaved.current;
      onSaved(made.id, isStaying);
    },
    onError: (error: Error) => {
      if (!draft.gone || !(error instanceof ApiError)) return;
      if (draft.discarded) return;
      setIsGone(true);
      queryClient.removeQueries({ queryKey: qk.intakeDraft(draft.id ?? '') });
      onGone(!away.current);
      if (away.current) onLeft();
    },
    onSettled: (_made: IntakeDraft | undefined, error: Error | null, { input }: IntakeSaveVars) => {
      if (unsettled.current.delete(input)) didLastSave.current = error === null;
      setSending((text) => (text === textOf(input) ? null : text));
      if (!endsWhenSaved.current || savesInQueue() > 1) return;
      setEnding(false);
      if (error === null && isSameCoach() && !isBackOnDraft()) onLeft();
    },
  });

  const discarding = useMutation({
    ...intakeDiscardOptions(queryClient, draft, scope, isSameCoach),
    onSuccess: (_: unknown, { done }: DiscardVars) => {
      if (isSameCoach()) done(null, !away.current);
    },
    onError: (error: Error, { done }: DiscardVars) => {
      setIsInDoubt(true);
      draft.discarded = false;
      closing.current = false;
      if (isSameCoach()) done(error, !away.current);
    },
  });

  const text = textOf(current);
  const known = sending ?? saved ?? textOf(blank);
  const isUnsaved =
    !isGone &&
    text !== null &&
    (text !== (saved ?? textOf(blank)) || mutation.isPending || mutation.isError || isInDoubt);
  const hold: IntakeHold = !isUnsaved ? 'nothing' : text === sending ? 'saving' : 'unsaved';

  const send = (input: IntakeDraftInput) => {
    setEnding(away.current);
    setSending(textOf(input));
    unsettled.current.add(input);
    if (live.current !== null) live.current.hold = 'saving';
    mutation.mutate({ input, signal: intakeDraftTimeout() });
  };
  const save = (input: IntakeDraftInput) => {
    if (current === null || isGone) return;
    const isResend = mutation.isError || (isInDoubt && sending === null);
    if (textOf(input) !== known || isResend) send(input);
  };

  useEffect(() => {
    live.current = {
      hold: current === null ? (live.current?.hold ?? 'nothing') : hold,
      input: current ?? live.current?.input ?? null,
      sendOnLeaving: (input) => {
        send(input);
        onHold('saving');
      },
      ending: () => setEnding(true),
      forgetLostSave: () => {
        unsettled.current.clear();
        setEnding(false);
        mutation.reset();
        setSending(null);
      },
      end: onLeft,
    };
  });

  const isKeepOver = hold === 'nothing' || (mutation.isError && sending === null);
  useEffect(() => {
    if (keeping === null || !isKeepOver) return;
    const isKept = hold === 'nothing' && !isGone;
    if (!isKept) closing.current = false;
    setKeeping(null);
    keeping.done(isKept);
  }, [keeping, isKeepOver, hold, isGone]);

  const isKnown = current !== null;
  useEffect(() => {
    if (isKnown) onHold(hold);
  }, [isKnown, hold]);

  useEffect(() => {
    if (!isUnsaved && !isWaiting) return undefined;
    const warn = (e: BeforeUnloadEvent) => {
      if (getSessionPresence()) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isUnsaved, isWaiting]);

  useLayoutEffect(() => {
    away.current = false;
    closing.current = false;
    if (unsettled.current.size > 0 && savesInQueue() === 0) live.current?.forgetLostSave();
    return () => {
      away.current = true;
      setKeeping(null);
      queueMicrotask(() => {
        const last = live.current;
        if (!away.current || last === null) return;
        const hasSettled = last.hold === 'saving' && unsettled.current.size === 0;
        const isAllSaved = last.hold === 'nothing' || (hasSettled && didLastSave.current);
        if (draft.gone || draft.discarded || isAllSaved || last.input === null) {
          last.end();
          return;
        }
        if (last.hold === 'unsaved' || hasSettled) last.sendOnLeaving(last.input);
        else last.ending();
      });
    };
  }, []);

  const state: IntakeSaveState =
    isGone || discarding.isPending || discarding.isSuccess
      ? 'none'
      : mutation.isPending
        ? 'saving'
        : mutation.isError || isInDoubt
          ? 'failed'
          : saved === null
            ? 'none'
            : 'saved';
  return {
    state,
    alert: state === 'failed' && mutation.isError ? failureWords(mutation.error) : '',
    save,
    retry: () => {
      if (current !== null && !isGone) send(current);
    },
    closing: () => {
      closing.current = true;
    },
    keep: (done: (isKept: boolean) => void) => {
      closing.current = true;
      setKeeping({ done });
      if (hold === 'unsaved' && current !== null) send(current);
    },
    stayed: () => {
      closing.current = false;
      setKeeping(null);
    },
    discard: (done: DiscardDone) => {
      closing.current = true;
      draft.discarded = true;
      discarding.mutate({ done, signal: intakeDraftTimeout() });
    },
    resumed: (input: IntakeDraftInput) => setSaved(textOf(input)),
  };
};
