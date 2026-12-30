'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { releaseGdDockHold, setGdDockHold } from '../../glass-deck/gd-dock/gd-dock-hold';
import { hasSignedOutHere } from '../shell/session-presence';
import { leaveWords } from './plan-deck-save-words';
import type { PlanDeckSaveModel } from './use-plan-deck-save';

type Go = () => void;

export const usePlanDeckLeave = ({
  count,
  isSaving,
  isKept,
  forget,
}: Pick<PlanDeckSaveModel, 'count' | 'isSaving' | 'isKept' | 'forget'>) => {
  const isDirty = count > 0;
  const [asking, setAsking] = useState<{ go: Go; isOpen: boolean } | null>(null);
  const [words, setWords] = useState(leaveWords(count, isKept));
  const waiting = useRef<Go | null>(null);

  const leave = useCallback(
    (go: Go) => {
      if (isSaving) {
        waiting.current = go;
        return;
      }
      if (!isDirty) {
        go();
        return;
      }
      setWords(leaveWords(count, isKept));
      setAsking({ go, isOpen: true });
    },
    [count, isSaving, isKept, isDirty],
  );

  useEffect(
    function syncDockGuardForUnsavedPlan() {
      const guard = (go: Go) => {
        leave(go);
        return true;
      };
      setGdDockHold({ away: false, guard: isDirty ? guard : null });
      return releaseGdDockHold;
    },
    [isDirty, leave],
  );

  useEffect(
    function finishQueuedExitAfterSaving() {
      if (isSaving) return;
      const go = waiting.current;
      waiting.current = null;
      if (!isDirty) go?.();
    },
    [isSaving, isDirty],
  );

  useEffect(
    function warnBeforeUnloadingDirtyPlan() {
      if (!isDirty) return undefined;
      const warn = (e: BeforeUnloadEvent) => {
        if (!hasSignedOutHere()) e.preventDefault();
      };
      window.addEventListener('beforeunload', warn);
      return () => window.removeEventListener('beforeunload', warn);
    },
    [isDirty],
  );

  const keep = () => setAsking((a) => a && { ...a, isOpen: false });

  return {
    open: asking?.isOpen === true && isDirty,
    words,
    leave,
    keep,
    act: () => {
      if (!isKept) forget();
      keep();
      asking?.go();
    },
  };
};

export type PlanDeckLeaveModel = ReturnType<typeof usePlanDeckLeave>;
