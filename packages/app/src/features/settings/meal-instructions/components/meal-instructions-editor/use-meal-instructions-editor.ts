'use client';

import { useSuspenseQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { mealInstructionsQueryOptions, useSaveMealInstructions } from '../../../../../api';
import { NEWER_VERSION_NOTICE } from '../../copy';

/**
 * The field shows the coach's draft, or the saved text while they have typed nothing. A newer saved
 * version never overwrites a draft, and nothing remounts, so focus and scroll stay. A version saved elsewhere
 * after the coach started typing is flagged as `newerSaved`.
 */
export const useMealInstructionsEditor = () => {
  const { instructions } = useSuspenseQuery(mealInstructionsQueryOptions()).data;
  const save = useSaveMealInstructions();
  const version = instructions?.version ?? 0;
  // `from` is the saved version the draft started from.
  const [draft, setDraftState] = useState<{ text: string; from: number } | null>(null);
  const text = draft?.text ?? instructions?.richText ?? '';
  const setDraft = (next: string) =>
    setDraftState((current) => ({ text: next, from: current?.from ?? version }));
  // This screen's own save is not news. The query can show it a render before `onSuccess` runs below.
  const newerSaved =
    draft !== null && version > draft.from && version !== save.data?.instructions.version;

  // VoiceOver does not speak a status that appears; React Native Web's call does nothing, the banner's role does.
  useEffect(() => {
    if (newerSaved) AccessibilityInfo.announceForAccessibility(NEWER_VERSION_NOTICE);
  }, [newerSaved]);

  // Cleared only if still what was sent: words typed while the save was in flight stay.
  const submit = () =>
    save.mutate(text, {
      onSuccess: ({ instructions: saved }) =>
        setDraftState((current) =>
          current === null || current.text === text ? null : { ...current, from: saved.version },
        ),
    });

  return { text, setDraft, save, submit, newerSaved };
};
