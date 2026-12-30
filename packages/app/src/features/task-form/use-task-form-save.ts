'use client';

import { useEffect, useRef, useState } from 'react';
import { toast, type GdGoPhase } from '@gymos/ui';
import { NotSentError } from '../../api/lost-save';
import type { createKeptValues, KeptPlace } from '../shell/kept-values';
import { watchSession } from '../shell/watch-session';
import type { TaskFormAlertWords } from './components/task-form-alert';
import {
  EarlierTryError,
  StoppedError,
  type TaskFormKept,
  type TaskFormSent,
} from './task-form-send';
import type { TaskForm } from './use-task-form';

const HOLD_MS = 700;
const HOLD_REDUCED_MS = 200;
const TOAST_MS = 4000;

type Press<Typed, Tried> = {
  at: KeptPlace | null;
  kept: TaskFormKept<Typed, Tried>;
};

export const useTaskFormSave = <Typed extends object, Tried>({
  clientId,
  at,
  store,
  refresh,
  form,
  setPhase,
  onTold,
}: {
  clientId: string;
  at: KeptPlace | null;
  store: Pick<ReturnType<typeof createKeptValues<TaskFormKept<Typed, Tried>>>, 'keep' | 'forget'>;
  refresh: () => void;
  form: TaskForm;
  setPhase: (phase: GdGoPhase) => void;
  onTold?: () => void;
}) => {
  const [failure, setFailure] = useState<TaskFormAlertWords | null>(null);
  const [checking, setChecking] = useState(false);
  const unsure = useRef<Tried | null>(null);
  const last = useRef<Press<Typed, Tried> | null>(null);
  const mark = (tried: Tried | null) => {
    unsure.current = tried;
    form.setUnsure(tried !== null);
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

  const succeed = (said: string, isSameSession: () => boolean) => {
    const tell = () => {
      if (!isSameSession()) return;
      toast.success(said, undefined, TOAST_MS);
      onTold?.();
    };
    if (!here.current) {
      tell();
      return true;
    }
    settle.current = () => {
      refresh();
      tell();
    };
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

  const send = async <Answer>({
    typed,
    request,
    said,
    onStopped,
  }: {
    typed: Typed;
    request: (sent: TaskFormSent<Typed, Tried>) => Promise<Answer>;
    said: (answer: Answer) => string | Promise<string>;
    onStopped?: (error: unknown) => void;
  }): Promise<boolean> => {
    const kept: TaskFormKept<Typed, Tried> = {
      typed,
      tried: unsure.current,
      alert: null,
      isDropped: false,
    };
    const isSameSession = watchSession();
    last.current = { at, kept };
    if (at !== null) store.keep(at, kept);
    setFailure(null);
    setPhase('waiting');
    setChecking(true);
    let answer: Answer;
    try {
      answer = await request({
        clientId,
        at,
        kept,
        isHere: () => here.current,
        isWanted: () => !kept.isDropped && !(here.current && form.isAskingToLeave()),
        onOut: (isOut) => setChecking(!isOut),
      });
    } catch (error) {
      setChecking(false);
      if (!here.current) return false;
      setPhase('idle');
      if (error instanceof NotSentError && !error.isStillWanted) return false;
      const cause = error instanceof EarlierTryError ? error.cause : error;
      mark(kept.tried);
      setFailure(kept.alert);
      if (kept.tried !== null && !(cause instanceof StoppedError)) refresh();
      onStopped?.(cause);
      return false;
    }
    setChecking(false);
    if (!isSameSession()) return false;
    return succeed(await said(answer), isSameSession);
  };

  const forget = () => {
    const press = last.current;
    if (press !== null && press.at !== null) store.forget(press.at, press.kept);
  };

  return {
    failure,
    setFailure,
    checking,
    send,
    forget,
    forgetTry: () => mark(null),
    drop: (isSent: boolean) => {
      if (last.current !== null && (checking || !isSent)) last.current.kept.isDropped = true;
      if (isSent) return;
      forget();
      settle.current = onTold ?? null;
    },
    restore: (kept: TaskFormKept<Typed, Tried>) => {
      last.current = { at, kept };
      mark(kept.tried);
      setFailure(kept.alert);
    },
  };
};
