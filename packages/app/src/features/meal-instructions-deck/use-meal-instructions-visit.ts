'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { hasSignedOutHere } from '../shell/session-presence';
import type { SaveFailure } from './meal-instructions-copy';

export type MealDraft = { version: number; saved: string; html: string };
export type LostText = { text: string; failure: SaveFailure };
export type MealKept = { draft: MealDraft | null; unanswered: LostText[] };

const NOTHING: MealKept = { draft: null, unanswered: [] };

export const useMealInstructionsVisit = () => {
  const latest = useRef(NOTHING);
  const [visit, setVisit] = useState({ n: 0, kept: NOTHING });
  useLayoutEffect(
    () => () => {
      const kept = hasSignedOutHere() ? NOTHING : latest.current;
      setVisit((v) => ({ n: v.n + 1, kept }));
    },
    [],
  );
  return { ...visit, latest };
};
