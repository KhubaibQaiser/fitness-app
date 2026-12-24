import { ApiError, type PlanWithItems } from '@gymos/contracts';
import { draftSaveFailure, unanswered } from './plan-deck-draft';
import {
  andList,
  isNetworkError,
  MOST_OPTIONS,
  type PlanDeckMeal,
  type PlanDeckState,
} from './plan-deck-view';

type Shown = Extract<PlanDeckState, { kind: 'plan' }>;

const optionKeys = (p: PlanWithItems): string =>
  [...new Set(p.items.map((i) => `${i.mealIndex}.${i.day}`))].sort().join(' ');

export const holdPlan = (
  held: Shown | null,
  next: PlanDeckState,
  { planId, checking }: { planId: string | null; checking: boolean },
): PlanDeckState => {
  if (held?.plan.plan.id !== planId) return next;
  if (next.kind === 'error') return next.failure === 'again' ? held : next;
  if (!checking) return next;
  if (next.kind === 'loading') return held;
  return next.kind === 'plan' && optionKeys(next.plan) !== optionKeys(held.plan) ? held : next;
};

export const newestOption = (p: PlanWithItems, mealIndex: number): number =>
  Math.max(0, ...p.items.filter((i) => i.mealIndex === mealIndex).map((i) => i.day));

export const optionCount = (n: number): string => `${n} option${n === 1 ? '' : 's'}`;

export const removeWords = (meal: PlanDeckMeal, optionKey: string) => {
  const at = meal.options.findIndex((o) => o.key === optionKey);
  const option = meal.options[at];
  if (option === undefined) throw new Error(`removeWords: no option ${optionKey}`);
  const letters = meal.options.map((o) => o.letter);
  const later = letters.slice(at + 1);
  const becomes = letters.slice(at, -1);
  const moves =
    later.length === 0
      ? ''
      : later.length === 1
        ? ` Option ${later.join()} becomes ${becomes.join()}.`
        : ` Options ${andList(later)} become ${andList(becomes)}.`;
  const again = letters.length - 1 < MOST_OPTIONS ? ' You can add one again later.' : '';
  return {
    title: `Remove ${meal.name} option ${option.letter}?`,
    line: `${meal.name} will have ${optionCount(letters.length - 1)} left.${moves}${again}`,
    removed: `${meal.name} option ${option.letter} removed.`,
  };
};

export type BuildFailure = { kind: 'moved' } | { kind: 'failed'; line: string; lost: boolean };

const FOOD_RULES_CHANGED =
  "The client's food rules changed while the plan was being made. Try again.";

export const buildFailure = (
  error: unknown,
  meal: Pick<PlanDeckMeal, 'name' | 'aimKcal'>,
  { no, unsure, wasLost = false }: { no: string; unsure: string; wasLost?: boolean },
): BuildFailure => {
  if (draftSaveFailure(error).kind === 'moved') return { kind: 'moved' };
  if (error instanceof ApiError && error.code === 'FOOD_RULES_CHANGED')
    return { kind: 'failed', line: FOOD_RULES_CHANGED, lost: false };
  const picked = error instanceof ApiError && error.code === 'FIT_FAILED';
  if (picked || (error instanceof ApiError && error.code === 'SOLVER_FAILED'))
    return {
      kind: 'failed',
      line: `${picked ? 'These' : 'The allowed'} foods can't reach ${meal.aimKcal === null ? 'the target' : `about ${meal.aimKcal} kcal`} for ${meal.name.toLowerCase()} inside the portion limits. ${no}`,
      lost: false,
    };
  const lost = wasLost || unanswered(error);
  const why = isNetworkError(error) ? 'The connection dropped' : 'Something went wrong';
  return { kind: 'failed', line: lost ? `${why}, so ${unsure}` : `${why}. ${no}`, lost };
};
