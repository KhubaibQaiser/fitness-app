'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { ApiError, type IntakeDraft, type IntakeDraftInput } from '@gymos/contracts';
import { intakeDraftTimeout, meQueryOptions, qk, refreshOnboarded } from '../../api';
import { getSessionPresence } from '../shell/session-presence';
import {
  intakeCreateOptions,
  intakeDiscardOptions,
  intakeSavedDraft,
  intakeSaveOptions,
  type IntakeCreated,
  type IntakeCreateRequest,
  type IntakeSaveVars,
} from './intake-save-options';
import type { IntakeHold, IntakeVisit } from './use-intake-visit';

export type IntakeSaveState = 'none' | 'saving' | 'saved' | 'failed';

/** What the alert region says after a failed save (design 5.2; the server's own words for one too large, 6). */
const failureWords = (error: unknown): string =>
  error instanceof ApiError && error.code === 'DRAFT_TOO_LARGE'
    ? error.title
    : 'The draft was not saved. Everything you entered is still here.';

const textOf = (input: IntakeDraftInput | null) => (input === null ? null : JSON.stringify(input));

type DiscardDone = (error: Error | null, onScreen: boolean) => void;
export type IntakeGone =
  | { is: 'gone' }
  | { is: 'found'; clientId: string; name: string }
  | { is: 'unknown'; name: string }
  | { is: 'client'; clientId: string; name: string; isChanged: boolean };

type DiscardVars = { done: DiscardDone; signal: AbortSignal };

type Live = {
  hold: IntakeHold;
  input: IntakeDraftInput | null;
  sendOnLeaving: (input: IntakeDraftInput) => void;
  ending: () => void;
  forgetLostSave: () => void;
  forgetLostCreate: () => void;
  end: () => void;
};

/**
 * The draft's autosave (design 5.2, O437). `current` is the intake as it stands and `blank` an untouched one, or
 * null until the coach's settings (and a resumed draft) are here. The screen calls `save` when a step changes, a
 * field is left or a choice is pressed; nothing is sent when nothing changed. Leaving the screen saves what is
 * left, and ends the visit once it is all saved; a failed save keeps the intake as it was, with its Retry.
 */
export const useIntakeSave = (
  { coachId, resumeId, isWaiting, onSaved, onHold, onEnding, onLeft }: IntakeVisit,
  current: IntakeDraftInput | null,
  blank: IntakeDraftInput | null,
  onGone: (onScreen: boolean, gone: IntakeGone) => void,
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

  const whatIsGone = (): IntakeGone => {
    const { attempt, found } = draft;
    if (found !== null) {
      const { isOwn, ...client } = found;
      const answers = JSON.stringify(live.current?.input?.data);
      const isSame = isOwn && answers === JSON.stringify(attempt?.answers.data);
      return { is: 'client', ...client, isChanged: !isSame };
    }
    return attempt === null ? { is: 'gone' } : { is: 'unknown', name: attempt.input.client.name };
  };
  const isToldGone = useRef(false);
  const endGone = () => {
    if (isToldGone.current) return;
    isToldGone.current = true;
    setIsGone(true);
    queryClient.removeQueries({ queryKey: qk.intakeDraft(draft.id ?? '') });
    if (draft.id !== null && (draft.found !== null || draft.attempt !== null))
      refreshOnboarded(queryClient, draft.id, draft.id);
    onGone(!away.current, whatIsGone());
    if (away.current) onLeft();
  };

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
      endGone();
    },
    onSettled: (_made: IntakeDraft | undefined, error: Error | null, { input }: IntakeSaveVars) => {
      if (unsettled.current.delete(input)) didLastSave.current = error === null;
      setSending((text) => (text === textOf(input) ? null : text));
      if (!endsWhenSaved.current || draft.creating !== null || savesInQueue() > 1) return;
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
      if (draft.gone && isSameCoach()) {
        endGone();
        return;
      }
      closing.current = false;
      if (isSameCoach()) done(error, !away.current);
    },
  });

  const createOptions = intakeCreateOptions(
    queryClient,
    draft,
    scope,
    isSameCoach,
    () => away.current,
    (made, answers) => {
      options.onSuccess(made);
      mutation.reset();
      setSending(null);
      setSaved(textOf(answers));
      onSaved(made.id, !away.current && !closing.current);
    },
  );
  const endCreate = (result: IntakeCreated | Error) => {
    const request = draft.creating;
    draft.creating = null;
    setEnding(false);
    if (request === null || !isSameCoach()) return;
    if (draft.gone) {
      endGone();
      return;
    }
    if (draft.isUnanswered && draft.id !== null) refreshOnboarded(queryClient, draft.id, draft.id);
    request.done(result, {
      isOnScreen: !away.current,
      sentName: draft.attempt?.input.client.name ?? null,
      isUnanswered: draft.isUnanswered,
    });
    if (draft.created && away.current) onLeft();
  };
  const creating = useMutation({ ...createOptions, onSuccess: endCreate, onError: endCreate });

  const text = textOf(current);
  const known = sending ?? saved ?? textOf(blank);
  const isUnsaved =
    !isGone &&
    text !== null &&
    (text !== (saved ?? textOf(blank)) ||
      sending !== null ||
      mutation.isPending ||
      mutation.isError ||
      isInDoubt);
  const hold: IntakeHold = !isUnsaved ? 'nothing' : text === sending ? 'saving' : 'unsaved';
  const isSentToCreate =
    draft.attempt !== null &&
    JSON.stringify(current?.data) === JSON.stringify(draft.attempt.answers.data);
  const visitHold = hold === 'unsaved' && isSentToCreate ? 'nothing' : hold;

  const isCreateOn = () => draft.creating !== null || draft.created;
  const send = (input: IntakeDraftInput) => {
    setEnding(away.current);
    setSending(textOf(input));
    unsettled.current.add(input);
    if (live.current !== null) live.current.hold = 'saving';
    mutation.mutate({ input, signal: intakeDraftTimeout() });
  };
  const save = (input: IntakeDraftInput) => {
    if (current === null || isGone || isCreateOn()) return;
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
      forgetLostCreate: () => endCreate(new Error('Intake create: dropped from the queue')),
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
    if (isKnown) onHold(visitHold);
  }, [isKnown, visitHold]);

  // A reload or a closed tab warns while something is not saved (design 8).
  useEffect(() => {
    if (!isUnsaved && !isWaiting && !creating.isPending) return undefined;
    const warn = (e: BeforeUnloadEvent) => {
      if (getSessionPresence()) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isUnsaved, isWaiting, creating.isPending]);

  useLayoutEffect(() => {
    away.current = false;
    closing.current = false;
    if (unsettled.current.size > 0 && savesInQueue() === 0) live.current?.forgetLostSave();
    const isCreateLost =
      draft.creating !== null &&
      queryClient.isMutating({ mutationKey: createOptions.mutationKey }) === 0;
    if (isCreateLost) live.current?.forgetLostCreate();
    return () => {
      away.current = true;
      setKeeping(null);
      // After this commit: Strict Mode runs the effect again at once, which is not a leave.
      queueMicrotask(() => {
        const last = live.current;
        if (!away.current || last === null) return;
        if (draft.creating !== null) {
          last.ending();
          return;
        }
        const hasSettled = last.hold === 'saving' && unsettled.current.size === 0;
        const isAllSaved =
          draft.attempt === null &&
          (last.hold === 'nothing' || (hasSettled && didLastSave.current));
        if (draft.gone || draft.discarded || draft.created || isAllSaved || last.input === null) {
          last.end();
          return;
        }
        if (last.hold !== 'saving' || hasSettled) last.sendOnLeaving(last.input);
        else last.ending();
      });
    };
  }, []);

  const state: IntakeSaveState =
    isGone || discarding.isPending || discarding.isSuccess || creating.isSuccess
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
      if (current !== null && !isGone && !isCreateOn()) send(current);
    },
    /** The coach pressed Close: a first save that lands now leaves the address to that navigation. */
    closing: () => {
      closing.current = true;
    },
    keep: (done: (isKept: boolean) => void) => {
      closing.current = true;
      setKeeping({ done });
      const isInDoubt = draft.attempt !== null && hold === 'nothing';
      if ((hold === 'unsaved' || isInDoubt) && current !== null) send(current);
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
    create: (request: Omit<IntakeCreateRequest, 'signal'>): boolean => {
      if (current === null || isGone || isCreateOn()) return false;
      draft.creating = { ...request, signal: intakeDraftTimeout() };
      creating.mutate();
      return true;
    },
    /** A resumed draft is on screen: this is what is saved already. */
    resumed: (input: IntakeDraftInput) => setSaved(textOf(input)),
  };
};
