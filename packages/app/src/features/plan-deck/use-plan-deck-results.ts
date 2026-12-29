import { useEffect, useMemo } from 'react';
import { useMe, usePlanResults, usePublicConfig } from '../../api';
import { unitPrefsFrom } from '../../lib/unit-prefs';
import { planResultWords } from './plan-deck-results';
import type { PlanDeckWent } from './plan-deck-view';

export const usePlanDeckResults = (clientId: string): ReadonlyMap<string, PlanDeckWent> => {
  const results = usePlanResults(clientId);
  const { weight } = unitPrefsFrom(useMe().data, usePublicConfig().data);

  useEffect(
    function logPlanResultsReadFailure() {
      if (results.error === null) return;
      console.error('[plan.results] read failed', { clientId, cause: results.error });
    },
    [results.error, clientId],
  );

  return useMemo(
    () =>
      new Map(
        (results.data?.items ?? []).map((r) => [
          r.planId,
          { from: r.from, to: r.to, words: planResultWords(r, weight) },
        ]),
      ),
    [results.data, weight],
  );
};
