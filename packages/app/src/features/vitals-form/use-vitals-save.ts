'use client';

import { onlineManager } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { ApiError, type Vitals } from '@gymos/contracts';
import { toast, type GdGoPhase } from '@gymos/ui';
import { useRecordVitalsHeld } from '../../api';
import type { TaskFormAlertWords } from '../task-form/task-form-alert';
import type { TaskForm } from '../task-form/use-task-form';
import { vitalsOnFile } from './vitals-on-file';

const HOLD_MS = 700;
const HOLD_REDUCED_MS = 200;
const TOAST_MS = 4000;
const NOT_SAVED = "The vitals weren't saved.";
const MAYBE_SAVED = 'The vitals may not be saved.';
const KEPT = 'Everything you entered is still here.';

type Body = Record<string, number | string>;
type Sent = { body: Body; known: ReadonlySet<string> };
type Answer = 'saved' | 'absent' | 'unknown';

const isUnanswered = (error: unknown, wasOnline: boolean) =>
  error instanceof ApiError ? error.status >= 500 : wasOnline || !(error instanceof TypeError);

const refusedWords = (error: unknown): TaskFormAlertWords => ({
  title: NOT_SAVED,
  sentence: `${error instanceof ApiError ? "The server didn't save them." : 'The connection dropped.'} ${KEPT}`,
  retry: true,
});

const unsureWords = (answer: Answer): TaskFormAlertWords => ({
  title: MAYBE_SAVED,
  sentence: `The save wasn't confirmed, and ${answer === 'absent' ? "they aren't in the history yet" : "the history couldn't be checked"}. ${KEPT}`,
  retry: true,
});

const FIRST_TRY_SAVED: TaskFormAlertWords = {
  title: 'Your first try was saved.',
  sentence: 'It has the values from before your last change. Saving again adds a second reading.',
  retry: false,
};

const isSame = (a: Body, b: Body) => Object.keys({ ...a, ...b }).every((key) => a[key] === b[key]);

export const useVitalsSave = ({
  clientId,
  firstName,
  items,
  form,
  setPhase,
}: {
  clientId: string;
  firstName: string;
  items: readonly Vitals[];
  form: TaskForm;
  setPhase: (phase: GdGoPhase) => void;
}) => {
  const { record, onFile, refresh } = useRecordVitalsHeld(clientId);
  const [failure, setFailure] = useState<TaskFormAlertWords | null>(null);
  const unsure = useRef<Sent | null>(null);
  const mark = (open: Sent | null) => {
    unsure.current = open;
    form.setUnsure(open !== null);
  };
  const here = useRef(true);
  const settle = useRef<(() => void) | null>(null);
  const runSettle = () => {
    const run = settle.current;
    settle.current = null;
    run?.();
  };
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
      if (unsure.current !== null) refresh();
      runSettle();
    };
  }, []);

  const lookUp = async ({ body, known }: Sent): Promise<Answer> => {
    try {
      return vitalsOnFile(await onFile(), known, body) ? 'saved' : 'absent';
    } catch (error) {
      console.error('[vitals.save] check failed', { operation: 'vitals.list', clientId, error });
      return 'unknown';
    }
  };
  const fail = (words: TaskFormAlertWords, open: Sent | null) => {
    if (open !== null) refresh();
    if (!here.current) {
      toast.error(words.title);
      return false;
    }
    mark(open);
    setPhase('idle');
    setFailure(words);
    return false;
  };
  const succeed = () => {
    settle.current = () => {
      refresh();
      toast.success(`Vitals saved for ${firstName}`, undefined, TOAST_MS);
    };
    if (!here.current) {
      runSettle();
      return true;
    }
    mark(null);
    setPhase('success');
    setTimeout(
      () => {
        if (here.current) form.leave(runSettle);
      },
      form.reduced ? HOLD_REDUCED_MS : HOLD_MS,
    );
    return true;
  };

  const send = async (body: Body) => {
    setFailure(null);
    setPhase('waiting');
    const open = unsure.current;
    if (open !== null) {
      const answer = await lookUp(open);
      if (answer === 'unknown') return fail(unsureWords(answer), open);
      if (answer === 'saved') {
        if (isSame(open.body, body)) return succeed();
        refresh();
        return fail(FIRST_TRY_SAVED, null);
      }
    }
    const sent: Sent = { body, known: new Set(items.map((row) => row.id)) };
    const wasOnline = onlineManager.isOnline();
    try {
      await record(body);
    } catch (error) {
      console.error('[vitals.save] failed', { operation: 'vitals.record', clientId, error });
      if (!isUnanswered(error, wasOnline)) return fail(refusedWords(error), null);
      const answer = await lookUp(sent);
      return answer === 'saved' ? succeed() : fail(unsureWords(answer), sent);
    }
    return succeed();
  };

  return { failure, setFailure, send };
};
