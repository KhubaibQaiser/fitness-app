import { describe, expect, it } from 'vitest';
import { ApiError, type PlanWithItems } from '@gymos/contracts';
import { draftItem, draftVersion, uncheckedDrift } from './plan-deck-edit-fixture';
import { buildFailure, holdPlan, newestOption, removeWords } from './plan-deck-options';
import type { PlanDeckMeal, PlanDeckState } from './plan-deck-view';

const planOf = (options: number[], id = 'p1'): PlanWithItems => ({
  plan: draftVersion({ id }),
  items: options.map(draftItem),
  meals: [],
});
const shown = (options: number[]): Extract<PlanDeckState, { kind: 'plan' }> => ({
  kind: 'plan',
  plan: planOf(options),
  drift: uncheckedDrift(),
  diff: null,
});
const at = { planId: 'p1', checking: true };

describe('holdPlan: an option added or removed never flashes the page', () => {
  const held = shown([1, 2]);
  it('keeps the page while the range check for the new options runs', () => {
    expect(holdPlan(held, { kind: 'loading' }, at)).toBe(held);
    expect(holdPlan(held, shown([1]), at)).toBe(held);
  });
  it('lets a change of foods through, and everything once the check has answered', () => {
    const same = shown([1, 1, 2]);
    expect(holdPlan(held, same, at)).toBe(same);
    const fewer = shown([1]);
    expect(holdPlan(held, fewer, { ...at, checking: false })).toBe(fewer);
  });
  it('keeps the plan when only reading it again failed (Review K, 646-2)', () => {
    const again = { kind: 'error', failure: 'again', cause: null } as const;
    const calm = { ...at, checking: false };
    expect(holdPlan(held, again, calm)).toBe(held);
    expect(holdPlan(held, again, { ...calm, planId: 'p2' })).toBe(again);
    const denied = { kind: 'error', failure: 'denied', cause: null } as const;
    expect(holdPlan(held, denied, calm)).toBe(denied);
  });
  it('never holds another plan, or an error', () => {
    const loading = { kind: 'loading' } as const;
    expect(holdPlan(held, loading, { ...at, planId: 'p2' })).toBe(loading);
    const none = { kind: 'none' } as const;
    expect(holdPlan(held, none, at)).toBe(none);
  });
});

const meal = (...letters: string[]): PlanDeckMeal => ({
  key: '3',
  name: 'Dinner',
  isSnack: false,
  aimKcal: '760',
  add: null,
  options: letters.map((letter, i) => ({
    key: `3.${i + 1}`,
    letter,
    foods: [],
    removed: [],
    sub: null,
    kcal: '0',
    target: null,
    seg: { name: letter, alert: null },
    mark: null,
    rangeWords: '',
    label: `Dinner option ${letter}`,
    changes: null,
    sheet: {
      title: `Dinner option ${letter}`,
      hint: null,
      rows: [],
      total: { tone: 'none', text: '', kcal: null },
      edit: null,
    },
  })),
});

describe('removeWords (17.8)', () => {
  it('says which options move up', () => {
    expect(removeWords(meal('A', 'B', 'C'), '3.1').line).toBe(
      'Dinner will have 2 options left. Options B and C become A and B. You can add one again later.',
    );
    expect(removeWords(meal('A', 'B', 'C'), '3.2').line).toBe(
      'Dinner will have 2 options left. Option C becomes B. You can add one again later.',
    );
    expect(removeWords(meal('A', 'B'), '3.2')).toEqual({
      title: 'Remove Dinner option B?',
      line: 'Dinner will have 1 option left. You can add one again later.',
      removed: 'Dinner option B removed.',
    });
  });

  it('promises a new option only when the meal then has room for one (#737)', () => {
    const line = (letters: string[], key: string) => removeWords(meal(...letters), key).line;
    expect(line(['A', 'B', 'C', 'D'], '3.4')).toBe('Dinner will have 3 options left.');
    expect(line(['A', 'B', 'C', 'D', 'E', 'F', 'G'], '3.3')).toBe(
      'Dinner will have 6 options left. Options D, E, F and G become C, D, E and F.',
    );
  });
});

describe('buildFailure (17.7 A)', () => {
  const lunch = { name: 'Lunch', aimKcal: '890' };
  const words = { no: 'Nothing was added.', unsure: 'it may be there.' };
  it('tells an impossible target from a lost connection and from a plan changed elsewhere', () => {
    expect(buildFailure(new ApiError(422, 'SOLVER_FAILED', 'x'), lunch, words)).toMatchObject({
      line: "The allowed foods can't reach about 890 kcal for lunch inside the portion limits. Nothing was added.",
      lost: false,
    });
    expect(buildFailure(new TypeError('Failed to fetch'), lunch, words)).toMatchObject({
      line: 'The connection dropped, so it may be there.',
      lost: true,
    });
    expect(buildFailure(new ApiError(429, 'RATE_LIMITED', 'x'), lunch, words)).toMatchObject({
      line: 'Something went wrong. Nothing was added.',
      lost: false,
    });
    expect(buildFailure(new ApiError(422, 'OPTION_LIMIT', 'x'), lunch, words)).toEqual({
      kind: 'moved',
    });
  });
  it.each([
    [
      'TARGET_OUT_OF_REACH',
      "These foods can't reach about 890 kcal for lunch inside the portion limits.",
    ],
    [
      'NO_AMOUNTS_IN_RANGE',
      "These foods can't reach about 890 kcal for lunch inside the portion limits.",
    ],
    [
      'DUPLICATE_FOOD, foodId=f1',
      'Rice is in this option twice. Remove one, then fit the amounts.',
    ],
    ['TOO_MANY_FOODS', 'This option has more than 8 foods. Remove some, then fit the amounts.'],
    [
      'SEARCH_LIMIT',
      "Couldn't find amounts for these foods in time. Change an amount yourself or swap a food.",
    ],
    ['SOMETHING_NEW', 'Something went wrong.'],
  ])('why the amounts could not be fitted: %s (O649, O664)', (reason, line) => {
    const cause = new ApiError(422, 'FIT_FAILED', 'x', `reason=${reason}`);
    const foods = [{ foodId: 'f1', foodName: 'rice' }];
    expect(buildFailure(cause, lunch, { ...words, no: 'Nothing was changed.', foods })).toEqual({
      kind: 'failed',
      line: `${line} Nothing was changed.`,
      lost: false,
    });
  });
  it.each([
    ['ALREADY_SAVED', 409],
    ['IDEMPOTENCY_CONFLICT', 422],
  ])('%s: the first try may have worked, so the plan is read again', (code, status) => {
    expect(buildFailure(new ApiError(status, code, 'x'), lunch, words)).toEqual({
      kind: 'failed',
      line: 'Something went wrong, so it may be there.',
      lost: true,
    });
  });
  it("the client's food rules changed meanwhile: says so, and nothing was lost (O530)", () => {
    expect(buildFailure(new ApiError(409, 'FOOD_RULES_CHANGED', 'x'), lunch, words)).toEqual({
      kind: 'failed',
      line: "The client's food rules changed while the plan was being made. Try again.",
      lost: false,
    });
  });
});

it('newestOption reads the option the server made', () => {
  expect(newestOption(planOf([1, 2, 3]), 1)).toBe(3);
});
