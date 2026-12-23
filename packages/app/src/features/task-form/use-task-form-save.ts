'use client';

import { onlineManager } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { ApiError } from '@gymos/contracts';
import { toast, type GdGoPhase } from '@gymos/ui';
import type { TaskFormAlertWords } from './task-form-alert';

const HOLD_MS = 700;
const HOLD_REDUCED_MS = 200;
const TOAST_MS = 4000;
const KEPT = 'Everything you entered is still here.';

type Check = () => Promise<boolean>;
type Sent<Body> = { body: Body; check: Check | null };
type Found = 'saved' | 'absent' | 'unknown';

const isUnanswered = (error: unknown) => !(error instanceof ApiError) || error.status >= 500;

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
  reduced,
  leave,
  setPhase,
}: {
  operation: string;
  clientId: string;
  request: (body: Body) => Promise<Answer>;
  checkFor?: (body: Body) => Check;
  refresh: () => void;
  words: { notSaved: string; maybeSaved: string; serverRefused: string; saved: string };
  refusal?: (error: ApiError) => TaskFormAlertWords | null;
  reduced: boolean;
  leave: (then: () => void) => void;
  setPhase: (phase: GdGoPhase) => void;
}) => {
  const [failure, setFailure] = useState<TaskFormAlertWords | null>(null);
  const [unsure, setUnsure] = useState<Sent<Body> | null>(null);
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
      runSettle();
    };
  }, []);

  const refusedWords = (error: unknown): TaskFormAlertWords => {
    const answered = error instanceof ApiError;
    return (
      (answered ? refusal?.(error) : null) ?? {
        title: words.notSaved,
        sentence: `${answered ? words.serverRefused : 'The connection dropped.'} ${KEPT}`,
        retry: true,
      }
    );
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
    if (!here.current) {
      toast.error(open === null ? words.notSaved : words.maybeSaved);
      return false;
    }
    setUnsure(open);
    setPhase('idle');
    setFailure(shown);
    return false;
  };
  const succeed = () => {
    settle.current = () => {
      refresh();
      toast.success(words.saved, undefined, TOAST_MS);
    };
    if (!here.current) {
      runSettle();
      return true;
    }
    setUnsure(null);
    setPhase('success');
    setTimeout(
      () => {
        if (here.current) leave(runSettle);
      },
      reduced ? HOLD_REDUCED_MS : HOLD_MS,
    );
    return true;
  };

  const send = async (body: Body) => {
    setFailure(null);
    setPhase('waiting');
    if (unsure !== null && unsure.check !== null) {
      const found = await lookUp(unsure.check);
      if (found === 'unknown') return fail(unsureWords(found), unsure);
      if (found === 'saved') {
        if (isSame(unsure.body, body)) return succeed();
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
    try {
      await request(body);
    } catch (error) {
      console.error(`[${operation}] failed`, { operation, clientId, error });
      if (!wasOnline || !isUnanswered(error)) return fail(refusedWords(error), null);
      if (sent.check === null) return fail(unsureWords(null), sent);
      const found = await lookUp(sent.check);
      return found === 'saved' ? succeed() : fail(unsureWords(found), sent);
    }
    return succeed();
  };

  const stop = (error: unknown) => {
    console.error(`[${operation}] stopped`, { operation, clientId, error });
    fail(unsure === null ? refusedWords(error) : unsureWords(null), unsure);
  };

  return {
    failure,
    setFailure,
    send,
    stop,
    succeed,
    isHere: () => here.current,
    unsure: unsure !== null,
  };
};
