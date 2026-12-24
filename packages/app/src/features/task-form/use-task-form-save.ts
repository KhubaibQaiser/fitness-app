'use client';

import { onlineManager } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { ApiError } from '@gymos/contracts';
import { toast, type GdGoPhase } from '@gymos/ui';
import { isAlreadySaved } from '../../api/lost-save';
import type { TaskFormAlertWords } from './task-form-alert';
import { isRefusal, mayBeSaved } from './task-form-unanswered';
import type { TaskForm } from './use-task-form';

const HOLD_MS = 700;
const HOLD_REDUCED_MS = 200;
const TOAST_MS = 4000;
const KEPT = 'Everything you entered is still here.';

type Check = () => Promise<boolean>;
type Sent<Body> = { body: Body; check: Check | null };
type Found = 'saved' | 'absent' | 'unknown';

const isSame = (a: object, b: object) => {
  const [x, y] = [new Map(Object.entries(a)), new Map(Object.entries(b))];
  return x.size === y.size && [...x].every(([key, value]) => y.get(key) === value);
};

export const useTaskFormSave = <Body extends object, Answer>({
  operation,
  clientId,
  request,
  checkFor,
  refresh,
  words,
  refusal,
  saidOf,
  form,
  setPhase,
}: {
  operation: string;
  clientId: string;
  request: (body: Body) => Promise<Answer>;
  checkFor?: (body: Body) => Check;
  refresh: () => void;
  words: { notSaved: string; maybeSaved: string; serverRefused: string; saved: string };
  refusal?: (error: ApiError) => TaskFormAlertWords | null;
  saidOf?: (answer: Answer, said: string) => Promise<string>;
  form: TaskForm;
  setPhase: (phase: GdGoPhase) => void;
}) => {
  const [failure, setFailure] = useState<TaskFormAlertWords | null>(null);
  const [checking, setChecking] = useState(false);
  const unsure = useRef<Sent<Body> | null>(null);
  const mark = (open: Sent<Body> | null) => {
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

  const ownWords = (error: unknown): TaskFormAlertWords | null =>
    error instanceof ApiError ? (refusal?.(error) ?? null) : null;
  const refusedWords = (error: unknown): TaskFormAlertWords =>
    ownWords(error) ?? {
      title: words.notSaved,
      sentence: `${error instanceof ApiError ? words.serverRefused : 'The connection dropped.'} ${KEPT}`,
      retry: true,
    };
  const unsureWords = (found: Found | null): TaskFormAlertWords => ({
    title: words.maybeSaved,
    sentence: `The save wasn't confirmed${
      found === null
        ? ''
        : found === 'absent'
          ? ", and they aren't in the history yet"
          : ", and the history couldn't be checked"
    }. ${KEPT}`,
    retry: true,
  });
  const lookUp = async (check: Check): Promise<Found> => {
    try {
      return (await check()) ? 'saved' : 'absent';
    } catch (error) {
      console.error(`[${operation}] check failed`, { operation, clientId, error });
      return 'unknown';
    }
  };
  const fail = (shown: TaskFormAlertWords, open: Sent<Body> | null) => {
    if (open !== null) refresh();
    if (!here.current) {
      if (open === null) toast.error(words.notSaved);
      else toast.warning(words.maybeSaved);
      return false;
    }
    mark(open);
    setPhase('idle');
    setFailure(shown);
    return false;
  };
  const succeed = (said = words.saved) => {
    settle.current = () => {
      refresh();
      toast.success(said, undefined, TOAST_MS);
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

  const failed = (error: unknown) => {
    const open = unsure.current;
    if (open === null) return fail(refusedWords(error), null);
    const own = ownWords(error) ?? unsureWords(null);
    return fail(own.title === words.notSaved ? { ...own, title: words.maybeSaved } : own, open);
  };

  const read = async <T extends object>(ask: () => Promise<T>): Promise<T | null> => {
    setFailure(null);
    setPhase('waiting');
    setChecking(true);
    try {
      const answer = await ask();
      if (!form.isAskingToLeave() && !form.isLeaving()) return answer;
      setPhase('idle');
    } catch (error) {
      console.error(`[${operation}] stopped`, { operation, clientId, error });
      if (!form.isLeaving()) failed(error);
    } finally {
      setChecking(false);
    }
    return null;
  };

  const send = async (
    body: Body,
    said = words.saved,
    again?: (error: unknown) => Promise<boolean> | null,
  ): Promise<boolean> => {
    setFailure(null);
    setPhase('waiting');
    const open = unsure.current;
    if (open !== null && open.check !== null) {
      const found = await lookUp(open.check);
      if (found === 'unknown') return fail(unsureWords(found), open);
      if (found === 'saved') {
        if (isSame(open.body, body)) return succeed(said);
        refresh();
        return fail(
          {
            title: 'Your first try was saved.',
            sentence:
              'It has the values from before your last change. Saving again adds a second reading.',
            retry: false,
          },
          null,
        );
      }
    }
    const sent: Sent<Body> = { body, check: checkFor?.(body) ?? null };
    const wasOnline = onlineManager.isOnline();
    let answer: Answer;
    try {
      answer = await request(body);
    } catch (error) {
      console.error(`[${operation}] failed`, { operation, clientId, error });
      const retried = again?.(error) ?? null;
      if (retried !== null) return retried;
      if (isAlreadySaved(error)) return succeed(said);
      if (!mayBeSaved(error, wasOnline)) {
        if (sent.check !== null && isRefusal(error)) mark(null);
        return failed(error);
      }
      if (sent.check === null) return fail(unsureWords(null), sent);
      const found = await lookUp(sent.check);
      return found === 'saved' ? succeed(said) : fail(unsureWords(found), sent);
    }
    return succeed(saidOf === undefined ? said : await saidOf(answer, said));
  };

  return {
    failure,
    setFailure,
    checking,
    read,
    send,
    succeed,
    stop: failed,
    refuse: (shown: TaskFormAlertWords) => fail(shown, null),
    unsureBody: () => unsure.current?.body ?? null,
    isHere: () => here.current,
  };
};
