import { ApiError, isUnanswered, type CheckIn, type PlanDiffEntry } from '@gymos/contracts';

/**
 * What the alert well says when a save fails (design.md 5.12). Nothing typed is lost in any case. `open` is a
 * check-in that may already hold this save, which the well offers to open.
 */
export type CheckInFailure = { title: string; sentence: string; open?: string };

const KEPT = 'Everything you entered is still here.';

export const saveFailure = (
  error: unknown,
  mode: 'form' | 'edit',
  offline: boolean,
): CheckInFailure => {
  if (offline)
    return {
      title: "You're offline.",
      sentence: 'Nothing was lost. Try again when you are back online.',
    };
  if (error instanceof ApiError && error.status === 422) {
    // The server's own title; the reason is known only for a new check-in (open point 5).
    return {
      title: error.title,
      sentence:
        mode === 'form' ? `There is no due check-in or active goal for this client. ${KEPT}` : KEPT,
    };
  }
  if (isUnanswered(error))
    return { title: "The server didn't answer.", sentence: 'The check-in may be saved.' };
  return { title: "The check-in wasn't saved.", sentence: `The server didn't save it. ${KEPT}` };
};

/** The due check-in the form was completing, when a fresh list shows it completed (a lost answer). */
export const savedBefore = (dueId: string | null, items: readonly CheckIn[]): string | null =>
  items.some((c) => c.id === dueId && c.status === 'COMPLETED') ? dueId : null;

export const alreadySavedFailure = (id: string): CheckInFailure => ({
  title: 'This check-in may already be saved.',
  sentence: 'It shows as done now. Open it to see the verdict.',
  open: id,
});

/**
 * An Apply answer for `askedFor`, kept only while that check-in is still the one shown, before and after the
 * follow-up pause; null means drop it (fix round 1, item 3).
 */
export const settleApply = async <R>(
  askedFor: string,
  result: R,
  shown: () => string | null,
  pause: Promise<unknown>,
): Promise<R | null> => {
  if (shown() !== askedFor) return null;
  await pause;
  return shown() === askedFor ? result : null;
};

/** A failed Apply (5.16): the server's first sentence when it is the quota, else the shipped one. */
export const applyFailure = (error: unknown): string => {
  if (isUnanswered(error))
    return "The server didn't answer. A new draft may be ready. Look at the plan before you try again.";
  if (error instanceof ApiError && error.code === 'FOOD_RULES_CHANGED') {
    return "The client's food rules changed while the plan was being made. The check-in is saved. Try again.";
  }
  const first =
    error instanceof ApiError && error.code === 'QUOTA_EXCEEDED'
      ? error.title
      : 'Adjustment generation failed';
  return `${first}. The verdict is saved and the plan is unchanged.`;
};

/** The apply route's diff, one row per food, meal and change, with the number of options it happens in. */
export const diffRows = (diff: readonly PlanDiffEntry[]) => {
  const rows = new Map<string, { what: string; change: string; days: Set<number> }>();
  for (const e of diff) {
    const change =
      e.kind === 'portion'
        ? `${e.fromGrams ?? '?'} g → ${e.toGrams ?? '?'} g`
        : e.kind === 'added'
          ? 'added'
          : 'removed';
    const key = `${e.foodId}|${e.slot}|${change}`;
    const row = rows.get(key) ?? {
      what: `${e.foodName}, ${e.slot}: `,
      change,
      days: new Set<number>(),
    };
    row.days.add(e.option);
    rows.set(key, row);
  }
  return [...rows.values()].map(({ what, change, days }) => ({
    what,
    change,
    days: ` in ${days.size} ${days.size === 1 ? 'option' : 'options'}`,
  }));
};
