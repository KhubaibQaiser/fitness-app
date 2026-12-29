import { ApiError, isUnanswered } from '@gymos/contracts';
import { mayBeSaved } from '../task-form/task-form-unanswered';
import { needsReason, reasonLine } from './plan-deck-reason';
import { generateOutcome, isNetworkError } from './plan-deck-view';

export const DRAFT_EXISTS_LINE =
  'This client already has a draft, so it was opened. No new draft was made.';
const UNREACHED = "The draft wasn't made: couldn't reach the server.";
const MAYBE_MADE = 'The draft may not have been made: no answer came back.';
const NO_GOAL = 'A plan starts with a goal. Targets and plans are worked out from it.';

export type NewDraftRefusal =
  | { kind: 'gate'; line: string }
  | { kind: 'exists'; planId: string }
  | { kind: 'moved' }
  | { kind: 'line'; line: string; retry: boolean };

const MOVED = new Set(['PLAN_NOT_LIVE', 'PLAN_CHANGED', 'PLAN_NOT_FOUND']);

export const newDraftRefusal = (error: unknown, canHaveArrived: boolean): NewDraftRefusal => {
  if (isNetworkError(error) || (error instanceof ApiError && isUnanswered(error)))
    return {
      kind: 'line',
      line: mayBeSaved(error, canHaveArrived) ? MAYBE_MADE : UNREACHED,
      retry: true,
    };
  if (error instanceof ApiError) {
    if (error.code === 'DRAFT_EXISTS')
      return { kind: 'exists', planId: error.detail?.replace('planId=', '') ?? '' };
    if (MOVED.has(error.code)) return { kind: 'moved' };
  }
  if (needsReason(error))
    return { kind: 'gate', line: reasonLine('A new draft is not started', error.detail) };
  const outcome = generateOutcome(error);
  switch (outcome.kind) {
    case 'refused':
      return { kind: 'line', line: outcome.line, retry: outcome.retry };
    case 'nogoal':
      return { kind: 'line', line: NO_GOAL, retry: false };
    case 'failed':
    case 'gate':
      throw new Error('newDraftRefusal: a new draft solves no plan from nothing', { cause: error });
  }
};

const options = (n: number) => `${n} ${n === 1 ? 'option' : 'options'}`;

export const newDraftLine = (notResized: number, forbidden: number): string | null => {
  const lines = [
    notResized === 0
      ? null
      : `${options(notResized)} could not be refitted and ${notResized === 1 ? 'is' : 'are'} marked out of range.`,
    forbidden === 0
      ? null
      : `${options(forbidden)} ${forbidden === 1 ? 'holds' : 'hold'} a food this client may no longer eat.`,
  ].filter((line) => line !== null);
  return lines.length === 0 ? null : lines.join(' ');
};
