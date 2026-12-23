'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { hasSignedOutHere } from '../shell/session-presence';

export type MealDraft = { version: number; saved: string; html: string };

export const useMealInstructionsVisit = () => {
  const latest = useRef<MealDraft | null>(null);
  const [visit, setVisit] = useState<{ n: number; draft: MealDraft | null }>({ n: 0, draft: null });
  useLayoutEffect(
    () => () => {
      const draft = hasSignedOutHere() ? null : latest.current;
      setVisit((v) => ({ n: v.n + 1, draft }));
    },
    [],
  );
  return { ...visit, latest };
};
