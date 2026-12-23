import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, type PlanOp } from '@gymos/contracts';
import { commit, render, resetRuntime } from '../../glass-deck/fake-react-test-runtime';
import type { PlanDeckMeal } from './plan-deck-view';

type Sent = { ops: PlanOp[]; ok: (made?: unknown) => void; fail: (cause: unknown) => void };
const m = vi.hoisted(() => ({ sent: [] as Sent[] }));

vi.mock('react', async () => (await import('../../glass-deck/fake-react-test-runtime')).fakeReact);
vi.mock('../../api', () => ({
  usePatchPlan: () => ({
    mutateAsync: (ops: PlanOp[]) =>
      new Promise((resolve, reject) => m.sent.push({ ops, ok: resolve, fail: reject })),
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
      sheet: { edit: edit(i + 1) },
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
  moved: vi.fn(),
  refetch: vi.fn(),
  choose: vi.fn(),
  bump: vi.fn(),
  build: vi.fn(),
  leave: vi.fn(),
};
let meal = lunch(2);
const segment = { focus: vi.fn() };
const page = { querySelector: vi.fn(() => segment) };
const hook = () => {
  const model = render(() =>
    usePlanDeckOptions({
      clientId: 'c1',
      planId: 'p1',
      meals: [meal],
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
  it('shows it only once its range check has answered, then offers Undo', async () => {
    planner();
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
    expect(last().ops).toEqual([{ op: 'remove-option', mealIndex: 1, option: 3 }]);
    last().fail(new TypeError('Failed to fetch'));
    await settled();
    expect(work().undo?.error).toBe('The connection dropped. Try again.');
    void hook().undo();
    last().ok();
    await settled();
    expect(spies.choose).toHaveBeenLastCalledWith('1', '1.2');
    expect(spies.say).toHaveBeenLastCalledWith('Option C removed. Lunch has 2 options.');
    expect(work().undo).toBeNull();
  });
  it('a lost answer is said and the plan is read again, so an option that did land shows', async () => {
    planner();
    last().fail(new TypeError('Failed to fetch'));
    await settled();
    expect(work()).toMatchObject({
      add: null,
      building: null,
      failed: { line: "Couldn't reach the server. Nothing was added." },
    });
    expect(spies.refetch).toHaveBeenCalledOnce();
    meal = lunch(3);
    expect(work().failed).toBeNull();
  });
  it('a plan published elsewhere is loaded again with no failure left behind', async () => {
    planner();
    last().fail(new ApiError(422, 'PLAN_NOT_EDITABLE', 'x'));
    await settled();
    expect(spies.moved).toHaveBeenCalledOnce();
    expect(work()).toMatchObject({ failed: null, building: null, add: 'C' });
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
    expect(last().ops).toEqual([{ op: 'remove-option', mealIndex: 1, option: 2 }]);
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
    last().fail(new TypeError('Failed to fetch'));
    await settled();
    expect(hook().remove).toMatchObject({
      open: true,
      busy: false,
      error: 'The connection dropped. Try again.',
    });
  });
});
