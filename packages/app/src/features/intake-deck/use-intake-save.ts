'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { ApiError, type IntakeDraft, type IntakeDraftInput } from '@gymos/contracts';
import { intakeDraftTimeout, meQueryOptions, qk, refreshOnboarded } from '../../api';
import { failedSaveMeta } from '../../api/failed-save';
import type { KeptPlace } from '../shell/kept-values';
import { getSessionPresence } from '../shell/session-presence';
import {
  createFailedSave,
  discardFailedSave,
  draftFailedSave,
  intakeHref,
  intakeKept,
  settleNewClient,
  type IntakeKept,
} from './intake-failed-saves';
import {
  intakeCreateOptions,
  intakeDiscardOptions,
  intakeFirstSend,
  intakeSavedDraft,
  intakeSaveOptions,
  type IntakeCreated,
  type IntakeCreateRequest,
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
type KeepDone = (isKept: boolean, error: Error | null) => void;
type Held = { at: KeptPlace; kept: IntakeKept };
export type IntakeGone =
  | { is: 'gone' }
  | { is: 'found'; clientId: string; name: string }
  | { is: 'unknown'; name: string }
  | { is: 'client'; clientId: string; name: string; isChanged: boolean };

type DiscardVars = { done: DiscardDone; signal: AbortSignal; held: Held[] };

type Live = {
  hold: IntakeHold;
  input: IntakeDraftInput | null;
  sendOnLeaving: (input: IntakeDraftInput) => void;
  ending: () => void;
  forgetLostSave: () => void;
  forgetLostCreate: () => void;
  end: () => void;
};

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
  const [keeping, setKeeping] = useState<{ done: KeepDone } | null>(null);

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

  const placeNow = (draftId = draft.id): KeptPlace | undefined =>
    coachId === null ? undefined : { coachId, place: intakeHref(draftId) };

  const mutation = useMutation({
    ...options,
    meta: failedSaveMeta(draftFailedSave(draft.id)),
    onSuccess: (made: IntakeDraft, { input, at, kept }: IntakeSaveVars) => {
      if (at !== undefined && kept !== undefined) {
        intakeKept.forget(at, kept);
        settleNewClient(at.coachId, made.id, at.place);
      }
      if (!isSameCoach()) return;
      options.onSuccess(made);
      setSaved(textOf(input));
      setIsInDoubt(false);
      const isStaying = !away.current && !closing.current && !endsWhenSaved.current;
      onSaved(made.id, isStaying);
    },
    onError: () => {
      if (!draft.gone) {
        setIsInDoubt(true);
        return;
      }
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
    meta: failedSaveMeta(discardFailedSave(draft.id)),
    onSuccess: (_: unknown, { done, held }: DiscardVars) => {
      for (const { at, kept } of held) intakeKept.forget(at, kept);
      if (coachId !== null && draft.id !== null) settleNewClient(coachId, draft.id);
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
      setIsInDoubt(false);
      const at = placeNow(made.id);
      const kept = at === undefined ? undefined : intakeKept.read(at);
      if (at !== undefined && kept?.input === answers) intakeKept.forget(at, kept);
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
    const { attempt } = draft;
    const unsure =
      attempt?.lostCause == null
        ? null
        : { name: attempt.input.client.name, cause: attempt.lostCause };
    request.done(result, {
      isOnScreen: !away.current,
      unsure,
      isUnanswered: draft.isUnanswered,
    });
    if (draft.created && away.current) onLeft();
  };
  const creating = useMutation({
    ...createOptions,
    meta: failedSaveMeta(createFailedSave(draft.id, current?.data.client?.name ?? '')),
    onSuccess: (result: IntakeCreated, held: Held | undefined) => {
      if (held !== undefined) intakeKept.forget(held.at, held.kept);
      if (coachId !== null && draft.id !== null) settleNewClient(coachId, draft.id);
      endCreate(result);
    },
    onError: endCreate,
  });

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
  const keepAnswers = (input: IntakeDraftInput): Held | undefined => {
    const at = placeNow();
    if (at === undefined) return undefined;
    if (draft.id === null) draft.unanswered ??= intakeFirstSend(input);
    const kept = { input, first: draft.unanswered };
    intakeKept.keep(at, kept);
    return { at, kept };
  };
  const send = (input: IntakeDraftInput) => {
    setEnding(away.current);
    setSending(textOf(input));
    unsettled.current.add(input);
    if (live.current !== null) live.current.hold = 'saving';
    mutation.mutate({ input, signal: intakeDraftTimeout(), ...keepAnswers(input) });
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
        mutation.reset();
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
  const keepError = mutation.error;
  useEffect(() => {
    if (keeping === null || !isKeepOver) return;
    const isKept = hold === 'nothing' && !isGone;
    if (!isKept) closing.current = false;
    setKeeping(null);
    keeping.done(isKept, isKept || isGone ? null : keepError);
  }, [keeping, isKeepOver, hold, isGone]);

  const isKnown = current !== null;
  useEffect(() => {
    if (isKnown) onHold(visitHold);
  }, [isKnown, visitHold]);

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
      : mutation.isPending || sending !== null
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
    closing: () => {
      closing.current = true;
    },
    keep: (done: KeepDone) => {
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
      const at = placeNow();
      const kept = at === undefined ? undefined : intakeKept.read(at);
      const held = at === undefined || kept === undefined ? [] : [{ at, kept }];
      discarding.mutate({ done, signal: intakeDraftTimeout(), held });
    },
    create: (request: Omit<IntakeCreateRequest, 'signal'>): boolean => {
      if (current === null || isGone || isCreateOn()) return false;
      draft.creating = { ...request, signal: intakeDraftTimeout() };
      creating.mutate(keepAnswers(request.answers));
      return true;
    },
    resumed: (input: IntakeDraftInput) => {
      setSaved(textOf(input));
      const at = placeNow(null);
      const first = at === undefined ? undefined : intakeKept.read(at)?.first;
      if (first?.draftId === null && textOf(first.input) === textOf(input))
        first.draftId = draft.id;
    },
    recalled: () => {
      const at = placeNow();
      const first = at === undefined ? undefined : intakeKept.read(at)?.first;
      if (first && !first.isRefused) draft.unanswered ??= first;
      setIsInDoubt(true);
    },
  };
};
