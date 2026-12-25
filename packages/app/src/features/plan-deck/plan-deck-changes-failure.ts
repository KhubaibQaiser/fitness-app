import { ApiError } from '@gymos/contracts';
import { unanswered } from './plan-deck-draft';

const TRY_LATER = 429;
const NO_DRAFT = new Set(['PLAN_NOT_EDITABLE', 'NOT_FOUND']);
const FOOD_REFUSALS = new Set(['ALLERGEN_CONFLICT', 'FOOD_RULE_CONFLICT']);

export type RefusedFood = { foodId: string; allergen: string | null; title: string };
export type ChangesFailure =
  | { kind: 'moved' }
  | { kind: 'gone' }
  | { kind: 'unreached' }
  | { kind: 'declined' }
  | ({ kind: 'refused' } & RefusedFood);

const detailOf = (error: ApiError, name: string): string | null =>
  new RegExp(`(?:^|, )${name}=([^,]+)`).exec(error.detail ?? '')?.[1] ?? null;

export const changesFailure = (error: unknown): ChangesFailure => {
  if (!(error instanceof ApiError)) return { kind: 'unreached' };
  if (error.code === 'PLAN_CHANGED') return { kind: 'moved' };
  if (NO_DRAFT.has(error.code)) return { kind: 'gone' };
  const foodId = FOOD_REFUSALS.has(error.code) ? detailOf(error, 'foodId') : null;
  if (foodId !== null)
    return {
      kind: 'refused',
      foodId,
      allergen: detailOf(error, 'allergen'),
      title: error.title,
    };
  return { kind: unanswered(error) || error.status === TRY_LATER ? 'unreached' : 'declined' };
};
