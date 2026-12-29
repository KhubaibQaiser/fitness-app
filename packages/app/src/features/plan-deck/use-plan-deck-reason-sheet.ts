'use client';

import { useState } from 'react';
import { usePlanDeckReason } from './use-plan-deck-reason';

type Words = { line: string; actLabel: string };

export const usePlanDeckReasonSheet = <T>(send: (target: T, reason: string) => void) => {
  const { value, error, fieldRef, set, clear, take } = usePlanDeckReason();
  const [target, setTarget] = useState<{ of: T } | null>(null);
  const [words, setWords] = useState<Words>({ line: '', actLabel: '' });
  return {
    ...words,
    open: target !== null,
    target: target?.of ?? null,
    value,
    error,
    fieldRef,
    set,
    ask: (of: T, next: Words) => {
      clear();
      setWords(next);
      setTarget({ of });
    },
    close: () => setTarget(null),
    act: () => {
      if (target === null) return;
      const reason = take();
      if (reason === null) return;
      setTarget(null);
      send(target.of, reason);
    },
  };
};

export type PlanDeckReasonSheetModel<T> = ReturnType<typeof usePlanDeckReasonSheet<T>>;
