import { ApiError, isUnanswered, type PlanVersion } from '@gymos/contracts';
import { MEAL_TEMPLATES } from '@gymos/core/nutrition';
import { mayBeSaved } from '../task-form/task-form-unanswered';
import { draftSaveFailure } from './plan-deck-draft';
import { FOOD_RULES_CHANGED } from './plan-deck-options';
import { isNetworkError, plural, thousands } from './plan-deck-view';

export type SnackPlan = Pick<PlanVersion, 'id' | 'status' | 'mealCount' | 'targets'>;

const isEditable = ({ status }: SnackPlan): boolean =>
  status === 'DRAFT' || status === 'NEEDS_REVIEW';

export const countToAddTo = (plan: SnackPlan): 3 | 4 | null =>
  isEditable(plan) && (plan.mealCount === 3 || plan.mealCount === 4) ? plan.mealCount : null;

export const countToRemoveFrom = (plan: SnackPlan): 4 | 5 | null =>
  isEditable(plan) && (plan.mealCount === 4 || plan.mealCount === 5) ? plan.mealCount : null;

export const snackAbout = (kcal: number, from: 3 | 4): string => {
  const snack = MEAL_TEMPLATES[from === 3 ? 4 : 5].find((meal) => meal.slot === 'snack');
  if (snack === undefined) throw new Error(`snackAbout: no snack after ${from} meals`);
  return thousands.format(kcal * snack.share);
};

const notRefitted = (kept: number): string => `${plural(kept, 'option')} could not be refitted.`;

export const keptLine = (kept: number): string | null =>
  kept === 0
    ? null
    : `${notRefitted(kept)} ${kept === 1 ? 'It kept its amounts and is' : 'They kept their amounts and are'} marked out of range.`;

const said = (...parts: readonly (string | null)[]): string =>
  parts.filter((part) => part !== null).join(' ');

export const addedWords = ({
  mealCount,
  isEmpty,
  kept,
}: {
  mealCount: 4 | 5;
  isEmpty: boolean;
  kept: number;
}): string =>
  said(
    mealCount === 5
      ? 'Snack added in the afternoon. The first snack is now the morning snack.'
      : 'Snack added.',
    isEmpty ? 'This snack is empty.' : null,
    kept === 0 ? null : notRefitted(kept),
  );

export const removedWords = (name: string, kept: number): string =>
  said(`${name} removed.`, kept === 0 ? null : notRefitted(kept));

export const removeQuestion = (name: string): string =>
  `Remove ${name === 'Snack' ? 'this snack' : `the ${name.toLowerCase()}`}`;

type AddFailure =
  { kind: 'moved' } | { kind: 'failed'; title: string; line: string; isUnsure: boolean };

const refusalLine = (error: unknown): string => {
  if (isNetworkError(error)) return "Couldn't reach the server. Nothing was added.";
  return error instanceof ApiError && error.code === 'FOOD_RULES_CHANGED'
    ? FOOD_RULES_CHANGED
    : 'Something went wrong. Nothing was added.';
};

export const addFailure = (error: unknown, canHaveArrived: boolean): AddFailure => {
  if (draftSaveFailure(error).kind === 'moved') return { kind: 'moved' };
  if (!mayBeSaved(error, canHaveArrived))
    return {
      kind: 'failed',
      title: "Couldn't add the snack",
      line: refusalLine(error),
      isUnsure: false,
    };
  return {
    kind: 'failed',
    title: 'The snack may not have been added',
    line: `${isUnanswered(error) ? 'No answer came back.' : 'Something went wrong on the server.'} Try again to make sure.`,
    isUnsure: true,
  };
};

type RemoveFailure = { kind: 'moved' } | { kind: 'failed'; words: string; isUnsure: boolean };

export const removeFailure = (error: unknown, canHaveArrived: boolean): RemoveFailure => {
  if (draftSaveFailure(error).kind === 'moved') return { kind: 'moved' };
  if (mayBeSaved(error, canHaveArrived))
    return {
      kind: 'failed',
      words: 'The snack may not have been removed. Try again to make sure.',
      isUnsure: true,
    };
  return {
    kind: 'failed',
    words: isNetworkError(error)
      ? "The snack wasn't removed: couldn't reach the server."
      : "The snack wasn't removed. Try again.",
    isUnsure: false,
  };
};
