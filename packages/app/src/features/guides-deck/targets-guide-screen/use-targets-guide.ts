'use client';

import { useState } from 'react';
import type { GoalPreset } from '@gymos/core/nutrition';
import { GOAL_PRESET_OPTIONS } from '../../../lib/goal-options';

export const useTargetsGuide = () => {
  const [goal, setGoal] = useState<GoalPreset>('LOSE');
  const pick = (id: string) => {
    const picked = GOAL_PRESET_OPTIONS.find(({ value }) => value === id);
    if (picked !== undefined) setGoal(picked.value);
  };
  return { goal, pick };
};
