import { ApiError } from '@gymos/contracts';
import type { PlanSummary } from '@gymos/contracts';
import { hasFirstTryArrived } from '../../api/lost-save';
import { pickPreferredPlanId } from '../../api/preferred-plan';
import { FOOD_RULE_NOT_SAVED } from '../../lib/food-rule-words';
import { generateOutcome, isNetworkError } from './plan-deck-view';

export type PlanMenuRow = {
  id: 'rename' | 'meals' | 'classic' | 'discard' | 'pdf';
  icon: 'edit' | 'swap' | 'x' | 'dl';
  label: string;
  small?: string;
  danger?: true;
  disabled?: true;
};

const RENAME: PlanMenuRow = { id: 'rename', icon: 'edit', label: 'Rename the plan' };
const MEALS: PlanMenuRow = {
  id: 'meals',
  icon: 'swap',
  label: 'New meals for the whole draft',
  small: 'Keeps the targets and the rules',
};
const CLASSIC: PlanMenuRow = { id: 'classic', icon: 'edit', label: 'Edit in the classic editor' };
const PDF: PlanMenuRow = {
  id: 'pdf',
  icon: 'dl',
  label: 'Download as PDF',
  small: 'The version the client follows',
};
const DISCARD: PlanMenuRow = { id: 'discard', icon: 'x', label: 'Discard this draft' };

export const planMenuRows = (status: PlanSummary['status'] | null): readonly PlanMenuRow[] => {
  switch (status) {
    case 'DRAFT':
      return [RENAME, MEALS, CLASSIC, { ...DISCARD, danger: true }];
    case 'NEEDS_REVIEW':
      return [
        RENAME,
        CLASSIC,
        { ...DISCARD, small: 'Only a draft can be discarded', disabled: true },
      ];
    case 'PUBLISHED':
      return [PDF, CLASSIC];
    case 'SUPERSEDED':
    case 'ARCHIVED':
    case null:
      return [CLASSIC];
  }
};

export const discardWords = (
  { id, version }: Pick<PlanSummary, 'id' | 'version'>,
  plans: readonly PlanSummary[],
) => {
  const live = plans.find((p) => p.status === 'PUBLISHED');
  const others = plans.filter((p) => p.id !== id);
  const next = others.find((p) => p.id === pickPreferredPlanId(others));
  return {
    title: `Discard draft version ${version}?`,
    line:
      live !== undefined
        ? `Version ${live.version} stays live. The draft's changes are lost.`
        : next?.status === 'DRAFT' || next?.status === 'NEEDS_REVIEW'
          ? `Draft version ${next.version} stays. This draft's changes are lost.`
          : 'The client has no plan until you generate a new draft.',
  };
};

export const renameWords = (title: string) =>
  title === '' ? 'Plan name cleared.' : `Plan named ${title}.`;

export const RENAME_UNSURE = "The name may not be saved. The save wasn't confirmed.";

const MOVED = new Set([
  'PLAN_NOT_EDITABLE',
  'PLAN_NOT_DISCARDABLE',
  'PLAN_CHANGED',
  'NOT_FOUND',
  'ITEM_NOT_FOUND',
  'OPTION_GAP',
  'OPTION_LIMIT',
  'OPTION_NOT_FOUND',
  'LAST_OPTION',
  'MEAL_NOT_FOUND',
]);

export const PLAN_MOVED = 'This plan was changed somewhere else, so it was loaded again.';

export type DraftSaveFailure = { kind: 'moved' } | { kind: 'failed'; line: string };

export const draftSaveFailure = (error: unknown): DraftSaveFailure =>
  error instanceof ApiError && MOVED.has(error.code)
    ? { kind: 'moved' }
    : {
        kind: 'failed',
        line: isNetworkError(error)
          ? 'The connection dropped. Try again.'
          : 'Something went wrong. Try again.',
      };

export const unanswered = (error: unknown): boolean =>
  !(error instanceof ApiError) || error.status >= 500 || hasFirstTryArrived(error);

const unsureSave = (error: unknown): string =>
  `${isNetworkError(error) ? 'The connection dropped' : 'Something went wrong'}, so this may not be saved.`;

export const unsureAdd = (error: unknown): string =>
  `${unsureSave(error)} Check the option before you add it again.`;

export type ItemSaveFailure = { kind: 'moved' } | { kind: 'failed'; line: string; retry: boolean };

export const itemSaveFailure = (error: unknown): ItemSaveFailure => {
  if (draftSaveFailure(error).kind === 'moved') return { kind: 'moved' };
  if (error instanceof ApiError && error.code === 'ALLERGEN_CONFLICT')
    return {
      kind: 'failed',
      line: 'Not saved: this food holds an allergen the client must avoid.',
      retry: false,
    };
  if (error instanceof ApiError && error.code === 'FOOD_RULE_CONFLICT')
    return {
      kind: 'failed',
      line: FOOD_RULE_NOT_SAVED,
      retry: false,
    };
  return {
    kind: 'failed',
    line: unanswered(error) ? unsureSave(error) : 'Not saved: something went wrong.',
    retry: true,
  };
};

export type NewMealsFailure =
  { kind: 'gate'; line: string } | { kind: 'failed'; line: string; reread: boolean };

export const newMealsFailure = (error: unknown): NewMealsFailure => {
  if (draftSaveFailure(error).kind === 'moved')
    return { kind: 'failed', line: PLAN_MOVED, reread: true };
  const outcome = generateOutcome(error);
  if (outcome.kind === 'gate') return outcome;
  return {
    kind: 'failed',
    line:
      outcome.kind === 'refused'
        ? outcome.line
        : "The allowed foods cannot reach this goal's targets inside the portion limits. Try again for a different mix.",
    reread: unanswered(error),
  };
};
