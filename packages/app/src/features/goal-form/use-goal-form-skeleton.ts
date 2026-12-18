'use client';

import { useFocusChain } from '@gymos/ui';
import { useBackOr } from '../../lib/use-back-navigation';

const ignore = () => undefined;

/** The goal form skeleton's Cancel and its fields' focus chain, as the form draws them before its data. */
export const useGoalFormSkeleton = () => ({
  goBack: useBackOr('/clients'),
  chain: useFocusChain(['startWeightKg', 'targetWeightKg'], { onSubmit: ignore }),
  ignore,
});
