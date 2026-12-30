'use client';

import { useInBrowser } from '../../components/use-in-browser';
import { MealInstructionsSky } from './components/meal-instructions-sky';
import { MealInstructionsPage } from './meal-instructions-page';
import { useMealInstructionsVisit } from './use-meal-instructions-visit';

export const MealInstructionsScreen = () => {
  const mounted = useInBrowser();
  const { n, kept, latest } = useMealInstructionsVisit();
  if (!mounted) return <MealInstructionsSky />;
  return <MealInstructionsPage key={n} kept={kept} latest={latest} />;
};
