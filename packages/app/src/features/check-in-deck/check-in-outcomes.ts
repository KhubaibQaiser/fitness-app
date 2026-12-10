import { ApiError, type PlanDiffEntry } from '@gymos/contracts';

/** What the alert well says when a save fails (design.md 5.12). Nothing typed is lost in any case. */
export type CheckInFailure = { title: string; sentence: string };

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
  if (error instanceof ApiError)
    return { title: "The check-in wasn't saved.", sentence: `The server didn't save it. ${KEPT}` };
  return { title: "The check-in wasn't saved.", sentence: `The connection dropped. ${KEPT}` };
};

/** A failed Apply (5.16): the server's first sentence when it is the quota, else the shipped one. */
export const applyFailure = (error: unknown): string => {
  const first =
    error instanceof ApiError && error.code === 'QUOTA_EXCEEDED'
      ? error.title
      : 'Adjustment generation failed';
  return `${first}. The verdict is saved and the plan is unchanged.`;
};

/** The apply route's diff, one row per food, meal and change, with the number of days it happens on. */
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
    row.days.add(e.day);
    rows.set(key, row);
  }
  return [...rows.values()].map(({ what, change, days }) => ({
    what,
    change,
    days: ` on ${days.size} ${days.size === 1 ? 'day' : 'days'}`,
  }));
};
