'use client';

import { useEffect, useRef, useState } from 'react';
import { ApiError } from '@gymos/contracts';
import { toast, type GdGoPhase } from '@gymos/ui';
import type { TaskFormAlertWords } from './task-form-alert';

const HOLD_MS = 700;
const HOLD_REDUCED_MS = 200;
const TOAST_MS = 4000;

export const useTaskFormSave = <Body, Answer>({
  operation,
  clientId,
  request,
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
  refresh: () => void;
  words: { notSaved: string; serverRefused: string; saved: (answer: Answer) => string };
  refusal?: (error: ApiError) => TaskFormAlertWords | null;
  reduced: boolean;
  leave: (then: () => void) => void;
  setPhase: (phase: GdGoPhase) => void;
}) => {
  const [failure, setFailure] = useState<TaskFormAlertWords | null>(null);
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

  const failureOf = (error: unknown): TaskFormAlertWords => {
    const answered = error instanceof ApiError;
    return (
      (answered ? refusal?.(error) : null) ?? {
        title: words.notSaved,
        sentence: `${answered ? words.serverRefused : 'The connection dropped.'} Everything you entered is still here.`,
        retry: true,
      }
    );
  };

  const send = async (body: Body) => {
    setFailure(null);
    setPhase('waiting');
    let answer: Answer;
    try {
      answer = await request(body);
    } catch (error) {
      console.error(`[${operation}] failed`, { operation, clientId, error });
      if (!here.current) {
        toast.error(words.notSaved);
        return false;
      }
      setPhase('idle');
      setFailure(failureOf(error));
      return false;
    }
    settle.current = () => {
      refresh();
      toast.success(words.saved(answer), undefined, TOAST_MS);
    };
    if (!here.current) {
      runSettle();
      return true;
    }
    setPhase('success');
    setTimeout(
      () => {
        if (here.current) leave(runSettle);
      },
      reduced ? HOLD_REDUCED_MS : HOLD_MS,
    );
    return true;
  };

  return { failure, setFailure, send };
};
