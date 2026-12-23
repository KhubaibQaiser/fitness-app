'use client';

import { useInBrowser } from '../../components/use-in-browser';
import { MealInstructionsPage } from './meal-instructions-page';
import { MealInstructionsSky } from './meal-instructions-sky';
import { useMealInstructionsVisit } from './use-meal-instructions-visit';

export const MealInstructionsScreen = () => {
  const mounted = useInBrowser();
  const { n, draft, latest } = useMealInstructionsVisit();
  if (!mounted) return <MealInstructionsSky />;
  return <MealInstructionsPage key={n} draft={draft} latest={latest} />;
};
