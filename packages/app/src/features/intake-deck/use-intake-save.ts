'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { ApiError, type IntakeDraft, type IntakeDraftInput } from '@gymos/contracts';
import { meQueryOptions, qk } from '../../api';
import { intakeSavedDraft, intakeSaveOptions } from './intake-save-options';
import type { IntakeHold, IntakeVisit } from './use-intake-visit';

export type IntakeSaveState = 'none' | 'saving' | 'saved' | 'failed';

const failureWords = (error: unknown): string =>
  error instanceof ApiError && error.code === 'DRAFT_TOO_LARGE'
    ? error.title
    : 'The draft was not saved. Everything you entered is still here.';

const textOf = (input: IntakeDraftInput | null) => (input === null ? null : JSON.stringify(input));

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
  const away = useRef(false);
  const closing = useRef(false);
  const endsWhenSaved = useRef(false);
  const unsettled = useRef(new Set<IntakeDraftInput>());
  const didLastSave = useRef(false);
  const live = useRef<Live | null>(null);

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
    onSuccess: (made: IntakeDraft, input: IntakeDraftInput) => {
      if (!isSameCoach()) return;
      options.onSuccess(made);
      setSaved(textOf(input));
      const isStaying = !away.current && !closing.current && !endsWhenSaved.current;
      onSaved(made.id, isStaying);
    },
    onError: (error: Error) => {
      if (!draft.gone || !(error instanceof ApiError)) return;
      setIsGone(true);
      queryClient.removeQueries({ queryKey: qk.intakeDraft(draft.id ?? '') });
      onGone(!away.current);
      if (away.current) onLeft();
    },
    onSettled: (_made: IntakeDraft | undefined, error: Error | null, input: IntakeDraftInput) => {
      if (unsettled.current.delete(input)) didLastSave.current = error === null;
      setSending((text) => (text === textOf(input) ? null : text));
      if (!endsWhenSaved.current || savesInQueue() > 1) return;
      setEnding(false);
      if (error === null && isSameCoach() && !isBackOnDraft()) onLeft();
    },
  });

  const text = textOf(current);
  const known = sending ?? saved ?? textOf(blank);
  const isUnsaved =
    !isGone &&
    text !== null &&
    (text !== (saved ?? textOf(blank)) || mutation.isPending || mutation.isError);
  const hold: IntakeHold = !isUnsaved ? 'nothing' : text === sending ? 'saving' : 'unsaved';

  const send = (input: IntakeDraftInput) => {
    setEnding(away.current);
    setSending(textOf(input));
    unsettled.current.add(input);
    if (live.current !== null) live.current.hold = 'saving';
    mutation.mutate(input);
  };
  const save = (input: IntakeDraftInput) => {
    if (current === null || isGone) return;
    if (textOf(input) !== known || mutation.isError) send(input);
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

  const isKnown = current !== null;
  useEffect(() => {
    if (isKnown) onHold(hold);
  }, [isKnown, hold]);

  useEffect(() => {
    if (!isUnsaved && !isWaiting) return undefined;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isUnsaved, isWaiting]);

  useLayoutEffect(() => {
    away.current = false;
    closing.current = false;
    if (unsettled.current.size > 0 && savesInQueue() === 0) live.current?.forgetLostSave();
    return () => {
      away.current = true;
      queueMicrotask(() => {
        const last = live.current;
        if (!away.current || last === null) return;
        const hasSettled = last.hold === 'saving' && unsettled.current.size === 0;
        const isAllSaved = last.hold === 'nothing' || (hasSettled && didLastSave.current);
        if (draft.gone || isAllSaved || last.input === null) {
          last.end();
          return;
        }
        if (last.hold === 'unsaved' || hasSettled) last.sendOnLeaving(last.input);
        else last.ending();
      });
    };
  }, []);

  const state: IntakeSaveState = isGone
    ? 'none'
    : mutation.isPending
      ? 'saving'
      : mutation.isError
        ? 'failed'
        : saved === null
          ? 'none'
          : 'saved';
  return {
    state,
    alert: state === 'failed' ? failureWords(mutation.error) : '',
    save,
    retry: () => {
      if (current !== null && !isGone) send(current);
    },
    closing: () => {
      closing.current = true;
    },
    resumed: (input: IntakeDraftInput) => setSaved(textOf(input)),
  };
};
