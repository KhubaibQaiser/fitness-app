'use client';

import { useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { mealInstructionsQueryOptions, useSaveMealInstructions } from '../../../api';

/**
 * The field shows the coach's draft, or the saved text while they have typed nothing. A newer saved
 * version never overwrites a draft, and nothing remounts, so focus and scroll stay.
 */
export const useMealInstructionsEditor = () => {
  const { instructions } = useSuspenseQuery(mealInstructionsQueryOptions()).data;
  const save = useSaveMealInstructions();
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? instructions?.richText ?? '';

  // Cleared only if still what was sent: words typed while the save was in flight stay.
  const submit = () =>
    save.mutate(text, {
      onSuccess: () => setDraft((current) => (current === text ? null : current)),
    });

  return { text, setDraft, save, submit };
};
