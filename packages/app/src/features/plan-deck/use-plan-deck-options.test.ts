import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, type PlanItem, type PlanOp } from '@gymos/contracts';
import { commit, render, resetRuntime, unmount } from '../../glass-deck/fake-react-test-runtime';
import type { PlanDeckMeal } from './plan-deck-view';

type Sent = {
  planId: string;
  ops: PlanOp[];
  ok: (made?: unknown) => void;
  fail: (cause: unknown) => void;
};
const m = vi.hoisted(() => ({ sent: [] as Sent[] }));

vi.mock('react', async () => (await import('../../glass-deck/fake-react-test-runtime')).fakeReact);
vi.mock('../../api', () => ({
  useEditPlan: () => ({
    mutateAsync: ({ planId, ops }: { planId: string; ops: PlanOp[] }) =>
      new Promise((resolve, reject) => m.sent.push({ planId, ops, ok: resolve, fail: reject })),
  }),
}));

const { usePlanDeckOptions } = await import('./use-plan-deck-options');

const lunch = (count: number): PlanDeckMeal => {
  const edit = (option: number) => ({
    mealIndex: 1,
    mealSlot: 'lunch',
    option,
    letter: 'ABC'.charAt(option - 1),
    only: count < 2,
    blocked: {},
  });
  return {
    key: '1',
    name: 'Lunch',
    aimKcal: '890',
    options: Array.from({ length: count }, (_, i) => ({
      key: `1.${i + 1}`,
      letter: 'ABC'.charAt(i),
      kcal: '882',
      rangeWords: 'in range',
      sheet: { edit: edit(i + 1), rows: [{ id: `${count}-${i}` }] },
    })),
    add:
      count > 2
        ? null
        : {
            key: `1.${count + 1}`,
            letter: 'ABC'.charAt(count),
            hint: '',
            sheet: { edit: edit(count + 1) },
          },
  } as unknown as PlanDeckMeal;
};
const made = (count: number) => ({
  items: Array.from({ length: count }, (_, i) => ({ mealIndex: 1, day: i + 1 })),
});

const spies = {
  say: vi.fn(),
  notify: vi.fn(),
  refetch: vi.fn(),
  choose: vi.fn(),
  bump: vi.fn(),
  build: vi.fn(),
  leave: vi.fn(),
};
let meal = lunch(2);
let food = 'rice';
let extra: PlanItem[] = [];
const itemsNow = () => [
  ...(meal.options.map((o, i) => ({
    id: o.sheet.rows[0]?.id,
    foodId: food,
    mealIndex: 1,
    day: i + 1,
  })) as unknown as PlanItem[]),
  ...extra,
];
let planId = 'p1';
let outdated = false;
const segment = { focus: vi.fn() };
const page = { querySelector: vi.fn(() => segment) };
const hook = () => {
  const model = render(() =>
    usePlanDeckOptions({
      clientId: 'c1',
      planId,
      meals: [meal],
      items: itemsNow(),
      outdated,
      page: { current: page as unknown as HTMLElement },
      covered: () => false,
      ...spies,
    }),
  );
  commit();
  return model;
};
const work = () => hook().workOf(meal);
const settled = () => new Promise((resolve) => setTimeout(resolve, 0));
const last = (): Sent => {
  const call = m.sent.at(-1);
  if (call === undefined) throw new Error('nothing sent');
  return call;
};
const planner = () => {
  hook().show('1');
  hook().choice.plan();
};

beforeEach(() => {
  resetRuntime();
  m.sent.length = 0;
  meal = lunch(2);
  food = 'rice';
  extra = [];
  planId = 'p1';
  outdated = false;
  segment.focus.mockClear();
  for (const spy of Object.values(spies)) spy.mockClear();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('the planner adds an option (17.7 A)', () => {
  it('builds in the meal, once, and hides the add button', () => {
    planner();
    expect(last().ops).toEqual([{ op: 'add-option', mealIndex: 1 }]);
    expect(work()).toMatchObject({ add: null, building: { letter: 'C' } });
    expect(hook().choice.open).toBe(false);
    hook().again('1');
    expect(m.sent).toHaveLength(1);
  });
  it('moves the focus to the building line, which is what a screen reader then reads', async () => {
    planner();
    hook();
    expect(page.querySelector).toHaveBeenLastCalledWith('[data-meal="1"] .bz5 .stage-l');
    expect(segment.focus).toHaveBeenCalledOnce();
    expect(spies.say).not.toHaveBeenCalled();
    last().fail(new ApiError(422, 'SOLVER_FAILED', 'x'));
    await settled();
    hook();
    expect(page.querySelector).toHaveBeenLastCalledWith('[data-meal="1"] .fail5 button');
    hook().again('1');
    hook();
    expect(page.querySelector).toHaveBeenLastCalledWith('[data-meal="1"] .bz5 .stage-l');
    expect(segment.focus).toHaveBeenCalledTimes(3);
  });
  it('shows it only once its range check has answered, then offers Undo', async () => {
    planner();
    hook();
    segment.focus.mockClear();
    last().ok(made(3));
    await settled();
    hook();
    expect(spies.choose).not.toHaveBeenCalled();
    expect(work().building).not.toBeNull();
    meal = lunch(3);
    hook();
    expect(spies.choose).toHaveBeenCalledWith('1', '1.3');
    expect(spies.bump).toHaveBeenCalledWith('1.3');
    expect(segment.focus).not.toHaveBeenCalled();
    hook();
    expect(page.querySelector).toHaveBeenLastCalledWith('[data-meal="1"] [aria-pressed="true"]');
    expect(segment.focus).toHaveBeenCalledOnce();
    expect(spies.say).toHaveBeenLastCalledWith(
      'Option C added to Lunch, 882 kilocalories, in range.',
    );
    expect(work()).toMatchObject({ building: null, undo: { letter: 'C' } });
  });
  it('Undo removes it and goes back to the option before it; an edit ends the offer', async () => {
    planner();
    last().ok(made(3));
    await settled();
    hook();
    meal = lunch(3);
    hook();
    void hook().undo();
    expect(last().ops).toEqual([
      { op: 'remove-option', mealIndex: 1, option: 3, shown: [{ id: '3-2', foodId: 'rice' }] },
    ]);
    last().fail(new ApiError(429, 'RATE_LIMITED', 'x'));
    await settled();
    expect(work().undo?.error).toBe('Something went wrong. Try again.');
    void hook().undo();
    last().ok();
    await settled();
    expect(spies.choose).toHaveBeenLastCalledWith('1', '1.2');
    expect(spies.say).toHaveBeenLastCalledWith('Option C removed. Lunch has 2 options.');
    expect(work().undo).toBeNull();
  });
  it('leaving the page ends the offer to undo and an old failure', async () => {
    planner();
    last().ok(made(3));
    await settled();
    hook();
    meal = lunch(3);
    hook();
    expect(work().undo).not.toBeNull();
    hook().hide();
    expect(work().undo).toBeNull();
    meal = lunch(2);
    planner();
    last().fail(new ApiError(422, 'SOLVER_FAILED', 'x'));
    await settled();
    hook().hide();
    expect(work().failed).toBeNull();
  });
  it('an Undo that failed after the coach left is still there when they are back', async () => {
    planner();
    last().ok(made(3));
    await settled();
    hook();
    meal = lunch(3);
    hook();
    void hook().undo();
    hook().hide();
    unmount();
    last().fail(new ApiError(429, 'RATE_LIMITED', 'x'));
    await settled();
    hook().hide();
    expect(work().undo?.error).toBe('Something went wrong. Try again.');
  });
  it('a lost answer is said and the plan is read again, so an option that did land shows', async () => {
    planner();
    last().fail(new TypeError('Failed to fetch'));
    await settled();
    expect(work()).toMatchObject({
      add: null,
      building: null,
      failed: {
        lost: true,
        line: 'The connection dropped, so option C may still appear. Check again before you add it.',
      },
    });
    expect(spies.refetch).toHaveBeenCalledOnce();
    meal = lunch(3);
    expect(work().failed).toBeNull();
  });
  it('a failed option takes the focus to its card, as the add sheet has closed', async () => {
    planner();
    last().fail(new ApiError(422, 'SOLVER_FAILED', 'x'));
    await settled();
    hook();
    expect(page.querySelector).toHaveBeenLastCalledWith('[data-meal="1"] .fail5 button');
    expect(segment.focus).toHaveBeenCalledOnce();
  });
  it('"Check again" after a lost answer reads the plan and never asks for a second option', async () => {
    planner();
    last().fail(new ApiError(503, 'INTERNAL', 'x'));
    await settled();
    hook().again('1');
    expect(m.sent).toHaveLength(1);
    expect(spies.refetch).toHaveBeenCalledTimes(2);
    expect(work()).toMatchObject({ failed: null, add: 'C' });
  });
  it('an Undo with no clear answer is never sent again: the next option would go', async () => {
    planner();
    last().ok(made(3));
    await settled();
    hook();
    meal = lunch(3);
    hook();
    void hook().undo();
    last().fail(new TypeError('Failed to fetch'));
    await settled();
    expect(work().undo).toMatchObject({ lost: true, busy: false });
    void hook().undo();
    expect(m.sent).toHaveLength(2);
  });
  it.each([
    ['has not drawn the changed plan yet', () => (outdated = true)],
    [
      'shows another option in its place',
      () => {
        const other = lunch(3);
        other.options.forEach((o) => o.sheet.rows.forEach((r) => (r.id = `new-${r.id}`)));
        meal = other;
      },
    ],
  ])('Undo sends nothing when the page %s, and says so', async (_, change) => {
    planner();
    last().ok(made(3));
    await settled();
    hook();
    meal = lunch(3);
    hook();
    change();
    void hook().undo();
    expect(m.sent).toHaveLength(1);
    expect(spies.notify).toHaveBeenLastCalledWith(
      'This plan was changed somewhere else, so it was loaded again.',
    );
    expect(work().undo).toBeNull();
  });
  it('Undo goes through when only the order of its foods changed', async () => {
    const [first, second] = ['x', 'y'].map(
      (id) => ({ id, foodId: id, mealIndex: 1, day: 3 }) as unknown as PlanItem,
    );
    if (!first || !second) throw new Error('no foods');
    planner();
    last().ok(made(3));
    await settled();
    hook();
    meal = lunch(3);
    extra = [first, second];
    hook();
    extra = [second, first];
    void hook().undo();
    expect(last().ops).toMatchObject([{ op: 'remove-option', option: 3 }]);
  });
  it('a build is let go when another draft takes over the page', () => {
    planner();
    planId = 'p2';
    hook();
    expect(work()).toMatchObject({ building: null, held: false });
  });
  it('a plan published elsewhere is loaded again with no failure left behind', async () => {
    planner();
    last().fail(new ApiError(422, 'PLAN_NOT_EDITABLE', 'x'));
    await settled();
    expect(spies.refetch).toHaveBeenCalledOnce();
    expect(spies.notify).toHaveBeenLastCalledWith(
      'This plan was changed somewhere else, so it was loaded again.',
    );
    expect(work()).toMatchObject({ failed: null, building: null, add: 'C' });
    expect(page.querySelector).toHaveBeenLastCalledWith(
      '[data-meal="1"] :is([aria-pressed="true"],.op)',
    );
    expect(segment.focus).toHaveBeenCalledOnce();
  });
  it('building it yourself opens the empty option and saves nothing', () => {
    hook().show('1');
    hook().choice.self();
    expect(spies.build).toHaveBeenCalledWith(meal.add);
    expect(m.sent).toHaveLength(0);
  });
});

describe('removing an option (17.8)', () => {
  it('asks first; then the option now in its place is chosen and the sheet closes', async () => {
    meal = lunch(3);
    hook().remove.show('1.2');
    expect(hook().remove).toMatchObject({ open: true, title: 'Remove Lunch option B?' });
    expect(m.sent).toHaveLength(0);
    void hook().remove.act();
    expect(last().ops).toEqual([
      { op: 'remove-option', mealIndex: 1, option: 2, shown: [{ id: '3-1', foodId: 'rice' }] },
    ]);
    last().ok();
    await settled();
    expect(spies.choose).toHaveBeenCalledWith('1', '1.2');
    expect(spies.leave).toHaveBeenCalledOnce();
    hook();
    expect(page.querySelector).toHaveBeenLastCalledWith(
      '[data-meal="1"] :is([aria-pressed="true"],.op)',
    );
    expect(segment.focus).toHaveBeenCalledOnce();
    expect(hook().remove.open).toBe(false);
  });
  it('sends the foods the option had when the question opened (KHU-103)', () => {
    hook().remove.show('1.2');
    food = 'egg';
    void hook().remove.act();
    expect(last().ops).toMatchObject([{ shown: [{ id: '2-1', foodId: 'rice' }] }]);
  });
  it('an open question counts the coach’s own swap once it is known to be saved', () => {
    hook().remove.show('1.2');
    food = 'egg';
    hook().confirmed((foods) => foods.map((f) => ({ ...f, foodId: 'egg' })));
    void hook().remove.act();
    expect(last().ops).toMatchObject([{ shown: [{ id: '2-1', foodId: 'egg' }] }]);
  });
  it('an open question counts a food the coach removed, too', () => {
    extra = [{ id: 'x', foodId: 'x', mealIndex: 1, day: 2 } as unknown as PlanItem];
    hook().remove.show('1.2');
    extra = [];
    hook().confirmed((foods) => foods.filter((f) => f.id !== 'x'));
    void hook().remove.act();
    expect(last().ops).toMatchObject([{ shown: [{ id: '2-1', foodId: 'rice' }] }]);
  });
  it('an open question goes through when only the order of the foods changed', () => {
    const [first, second] = ['x', 'y'].map(
      (id) => ({ id, foodId: id, mealIndex: 1, day: 2 }) as unknown as PlanItem,
    );
    if (!first || !second) throw new Error('no foods');
    extra = [first, second];
    hook().remove.show('1.2');
    extra = [second, first];
    void hook().remove.act();
    expect(last().ops).toMatchObject([{ op: 'remove-option', option: 2 }]);
  });
  it('the last one removed chooses the one before it', async () => {
    hook().remove.show('1.2');
    void hook().remove.act();
    last().ok();
    await settled();
    expect(spies.choose).toHaveBeenCalledWith('1', '1.1');
  });
  it("never a meal's only option, and a failure keeps the question open", async () => {
    meal = lunch(1);
    hook().remove.show('1.1');
    expect(hook().remove.open).toBe(false);
    meal = lunch(2);
    hook().remove.show('1.1');
    void hook().remove.act();
    last().fail(new ApiError(429, 'RATE_LIMITED', 'x'));
    await settled();
    expect(hook().remove).toMatchObject({
      open: true,
      busy: false,
      moved: false,
      failure: { words: 'Something went wrong. Try again.', isUnsure: false, attempt: 1 },
    });
  });
  it('with no clear answer the question only closes: a repeat would remove the next option', async () => {
    meal = lunch(3);
    hook().remove.show('1.2');
    void hook().remove.act();
    last().fail(new TypeError('Failed to fetch'));
    await settled();
    expect(hook().remove).toMatchObject({
      open: true,
      moved: true,
      failure: { isUnsure: true },
    });
    expect(hook().remove.failure?.words).toContain('so this may not be removed');
    expect(spies.refetch).toHaveBeenCalledOnce();
    void hook().remove.act();
    expect(m.sent).toHaveLength(1);
    expect(hook().remove.open).toBe(false);
    expect(spies.leave).toHaveBeenCalledOnce();
    expect(segment.focus).toHaveBeenCalled();
    expect(page.querySelector).toHaveBeenLastCalledWith(
      '[data-meal="1"] :is([aria-pressed="true"],.op)',
    );
  });
  it.each([
    ['another draft took over the page', () => (planId = 'p2')],
    ['the options moved behind it', () => (meal = lunch(3))],
    ['the changed plan is not drawn yet', () => (outdated = true)],
  ])('sends nothing when %s, and says so', (_, change) => {
    hook().remove.show('1.2');
    change();
    void hook().remove.act();
    expect(m.sent).toHaveLength(0);
    expect(hook().remove).toMatchObject({
      open: true,
      moved: true,
      error: 'This plan was changed somewhere else, so it was loaded again.',
    });
  });
});
