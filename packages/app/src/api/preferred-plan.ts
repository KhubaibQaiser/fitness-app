import { type PlanSummary } from '@gymos/contracts';

/** The plan the Plan screen opens first; the server prefetch picks with the same rule. */
export const pickPreferredPlanId = (plans: PlanSummary[]): string | null => {
  const preferred =
    plans.find((p) => p.status === 'NEEDS_REVIEW') ??
    plans.find((p) => p.status === 'DRAFT') ??
    plans.find((p) => p.status === 'PUBLISHED') ??
    plans[0] ??
    null;
  return preferred?.id ?? null;
};
