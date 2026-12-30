'use client';

import { thousands } from '../plan-deck-view';
import { usePlanDeckCount } from '../use-plan-deck-count';

export const PlanDeckCount = ({ value }: { value: number | null }) => {
  const shown = usePlanDeckCount(value);
  return <>{shown === null ? '–' : thousands.format(shown)} kcal</>;
};
