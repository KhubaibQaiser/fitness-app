'use client';

import { useEffect, useRef, useState } from 'react';
import { ApiError } from '@gymos/contracts';
import { toast, type GdGoPhase } from '@gymos/ui';
import { useRecordVitalsHeld } from '../../api';
import type { TaskFormAlertWords } from '../task-form/task-form-alert';

const HOLD_MS = 700;
const HOLD_REDUCED_MS = 200;
const TOAST_MS = 4000;
const NOT_SAVED = "The vitals weren't saved.";
const KEPT = 'Everything you entered is still here.';

const failureOf = (error: unknown): TaskFormAlertWords => ({
  title: NOT_SAVED,
  sentence: `${error instanceof ApiError ? "The server didn't save them." : 'The connection dropped.'} ${KEPT}`,
  retry: true,
});

export const useVitalsSave = ({
  clientId,
  firstName,
  reduced,
  leave,
  setPhase,
}: {
  clientId: string;
  firstName: string;
  reduced: boolean;
  leave: (then: () => void) => void;
  setPhase: (phase: GdGoPhase) => void;
}) => {
  const { record, refresh } = useRecordVitalsHeld(clientId);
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

  const send = async (body: Record<string, number | string>) => {
    setFailure(null);
    setPhase('waiting');
    try {
      await record(body);
    } catch (error) {
      console.error('[vitals.save] failed', { operation: 'vitals.record', clientId, error });
      if (!here.current) {
        toast.error(NOT_SAVED);
        return false;
      }
      setPhase('idle');
      setFailure(failureOf(error));
      return false;
    }
    settle.current = () => {
      refresh();
      toast.success(`Vitals saved for ${firstName}`, undefined, TOAST_MS);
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
