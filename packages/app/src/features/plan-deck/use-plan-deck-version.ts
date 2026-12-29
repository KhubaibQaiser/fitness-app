import { useEffect, useState } from 'react';
import { useMe, usePlan, usePlanResults, usePublicConfig } from '../../api';
import { unitPrefsFrom } from '../../lib/unit-prefs';
import { versionAdherence, versionChart, versionFacts, versionMeals } from './plan-deck-version';
import { failureOf, READ_FAILURE_LINE, type PlanDeckVersionRow } from './plan-deck-view';

export const usePlanDeckVersion = (
  clientId: string,
  rows: readonly PlanDeckVersionRow[] | null,
) => {
  const [id, setId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [waited, setWaited] = useState(false);
  const { weight } = unitPrefsFrom(useMe().data, usePublicConfig().data);
  const result = usePlanResults(clientId).data?.items.find((r) => r.planId === id);
  const row = rows?.find((r) => r.key === id);
  const plan = usePlan(id);

  useEffect(
    function logPlanVersionReadFailure() {
      if (plan.error === null) return;
      console.error('[plan.version] read failed', { clientId, planId: id, cause: plan.error });
    },
    [plan.error, clientId, id],
  );

  const shown =
    result === undefined || row?.hint === undefined
      ? null
      : {
          name: row.name,
          chip: row.chip,
          hint: row.hint,
          unit: weight,
          chart: versionChart(result, weight),
          planned: result.goal !== null,
          facts: versionFacts(result, weight),
          adherence: versionAdherence(result.ratings),
          meals: plan.data === undefined ? null : versionMeals(plan.data),
        };

  const mealsError =
    plan.data === undefined && plan.error !== null
      ? READ_FAILURE_LINE[failureOf(plan.error)]
      : null;
  const isOpen = open && shown !== null;
  const loading = isOpen && shown.meals === null && mealsError === null;

  useEffect(
    function trackVersionMealsWait() {
      if (loading) setWaited(true);
      else if (!isOpen) setWaited(false);
    },
    [loading, isOpen],
  );

  const arrived = isOpen && shown.meals !== null;
  const spoken = loading ? 'Loading foods.' : arrived ? 'Foods loaded.' : '';

  return {
    shown,
    open: isOpen,
    say: { text: waited ? spoken : '', n: 0 },
    mealsError,
    onRetry: () => void plan.refetch(),
    show: (key: string) => {
      setId(key);
      setOpen(true);
    },
    close: () => setOpen(false),
  };
};

export type PlanDeckVersionModel = ReturnType<typeof usePlanDeckVersion>;
