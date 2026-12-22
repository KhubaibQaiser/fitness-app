'use client';

import { useSuspenseQuery } from '@tanstack/react-query';
import { mealInstructionsQueryOptions, useSaveMealInstructions } from '../../../api';
import { MealInstructionsForm } from './meal-instructions-form';

/** The loaded screen. It owns the save, so the Saved card outlives the form's re-key on a new version. */
export const MealInstructionsEditor = () => {
  const { instructions } = useSuspenseQuery(mealInstructionsQueryOptions()).data;
  const save = useSaveMealInstructions();

  return (
    <MealInstructionsForm
      key={instructions?.version ?? 0}
      initialText={instructions?.richText ?? ''}
      save={save}
    />
  );
};
