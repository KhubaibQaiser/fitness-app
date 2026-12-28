'use client';

import { useState } from 'react';
import type { GoalPreset } from '@gymos/core/nutrition';
import { usePublicConfig } from '../../../api';
import { guideHeadingId } from '../use-guide-page';
import { targetsPaces } from './targets-guide-paces';

export const useTargetsGuide = () => {
  const [goal, setGoal] = useState<GoalPreset>('LOSE');
  const config = usePublicConfig();
  const retry = async () => {
    await config.refetch();
    document.getElementById(guideHeadingId('goal'))?.focus({ preventScroll: true });
  };
  return {
    goal,
    setGoal,
    loading: config.isPending,
    failed: config.isLoadingError,
    paces: targetsPaces(config.data?.nutrition?.weeklyDeltaKg),
    retry: () => void retry(),
  };
};
