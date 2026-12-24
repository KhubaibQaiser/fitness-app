'use client';

import { thousands } from './plan-deck-view';
import { usePlanDeckCount } from './use-plan-deck-count';

export const PlanDeckCount = ({ value }: { value: number }) => (
  <>{thousands.format(usePlanDeckCount(value))} kcal</>
);
