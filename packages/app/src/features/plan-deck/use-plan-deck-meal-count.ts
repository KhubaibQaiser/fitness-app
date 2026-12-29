'use client';

import { useState } from 'react';
import type { PlanWithItems } from '@gymos/contracts';

export type MealCountAt = { planId: string; mealCount: 3 | 4 | 5 };
type Change = MealCountAt & { kind: 'add' | 'remove' };

export const isMealCountAt = (at: MealCountAt | null, plan: PlanWithItems | null): boolean =>
  at !== null &&
  plan !== null &&
  at.planId === plan.plan.id &&
  at.mealCount === plan.plan.mealCount;

export const usePlanDeckMealCount = (plan: PlanWithItems | null) => {
  const [change, setChange] = useState<Change | null>(null);
  return { change: isMealCountAt(change, plan) ? change : null, setChange };
};

export type PlanDeckMealCountModel = ReturnType<typeof usePlanDeckMealCount>;
