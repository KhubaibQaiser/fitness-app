import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, type PlanItem, type PlanOp } from '@gymos/contracts';
import { commit, render, resetRuntime, unmount } from '../../glass-deck/fake-react-test-runtime';
import type { PlanDeckMeal } from './plan-deck-view';
import type { PlanDeckSaveModel } from './use-plan-deck-save';

type Sent = {
  planId: string;
  ops: PlanOp[];
  shown?: unknown;
  ok: (made?: unknown) => void;
  fail: (cause: unknown) => void;
};
const m = vi.hoisted(() => ({ sent: [] as Sent[] }));

vi.mock('react', async () => (await import('../../glass-deck/fake-react-test-runtime')).fakeReact);
vi.mock('../../api', () => ({
  useEditPlan: () => ({
    mutateAsync: ({ planId, ops, shown }: Pick<Sent, 'planId' | 'ops' | 'shown'>) =>
      new Promise((resolve, reject) =>
        m.sent.push({ planId, ops, shown, ok: resolve, fail: reject }),
      ),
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
const waiting = {
  count: 0,
  isFull: false,
  isSaving: false,
  isReading: false,
  isMoved: vi.fn(() => false),
  first: vi.fn((): Promise<object | null> => Promise.resolve({ items: [] })),
  removeOption: vi.fn(() => true),
  explain: vi.fn(),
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
      save: waiting as unknown as PlanDeckSaveModel,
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
const planner = async () => {
  hook().show('1');
  hook().choice.plan();
  await settled();
};

beforeEach(() => {
  Object.assign(waiting, { count: 0, isFull: false, isSaving: false, isReading: false });
  for (const value of Object.values(waiting)) if (vi.isMockFunction(value)) value.mockClear();
  waiting.isMoved.mockReturnValue(false);
  waiting.first.mockResolvedValue({ items: [] });
  waiting.removeOption.mockReturnValue(true);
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
  it('builds in the meal, once, and hides the add button', async () => {
    await planner();
    expect(last().ops).toEqual([{ op: 'add-option', mealIndex: 1 }]);
    expect(last().shown).toEqual([]);
    expect(work()).toMatchObject({ add: null, building: { letter: 'C' } });
    expect(hook().choice.open).toBe(false);
    hook().again('1');
    expect(m.sent).toHaveLength(1);
  });
  it('moves the focus to the building line, which is what a screen reader then reads', async () => {
    await planner();
    hook();
    expect(page.querySelector).toHaveBeenLastCalledWith('[data-meal="1"] .bz5 .stage-l');
    expect(segment.focus).toHaveBeenCalledOnce();
    expect(spies.say).not.toHaveBeenCalled();
    last().fail(new ApiError(422, 'SOLVER_FAILED', 'x'));
    await settled();
    hook();
    expect(page.querySelector).toHaveBeenLastCalledWith('[data-meal="1"] .fail5 button');
    hook().again('1');
    await settled();
    hook();
    expect(page.querySelector).toHaveBeenLastCalledWith('[data-meal="1"] .bz5 .stage-l');
    expect(segment.focus).toHaveBeenCalledTimes(3);
  });
  it('shows it only once its range check has answered, then offers Undo', async () => {
    await planner();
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
    expect(page.querySelector).toHaveBeenLastCalledWith(
      '[data-meal="1"] :is([aria-pressed="true"],.op)',
    );
    expect(segment.focus).toHaveBeenCalledOnce();
    expect(spies.say).toHaveBeenLastCalledWith(
      'Option C added to Lunch, 882 kilocalories, in range.',
    );
    expect(work()).toMatchObject({ building: null, undo: { letter: 'C' } });
  });
  describe('for a client who needs a reason (O825)', () => {
    const gate = new ApiError(403, 'BLOCKED_REQUIRES_OVERRIDE', 'x', 'PREGNANCY');
    const asked = async () => {
      vi.mocked(console.error).mockClear();
      await planner();
      last().fail(gate);
      await settled();
      return hook().reason;
    };
    it('asks in the reason box and adds the option with it', async () => {
      const box = await asked();
      expect(work()).toMatchObject({ add: 'C', building: null, failed: null });
      expect(console.error).not.toHaveBeenCalled();
      expect(box).toMatchObject({
        open: true,
        line: 'An option is not added by itself for a client who is pregnant. Your reason is kept in the audit log.',
        actLabel: 'Override and add',
      });
      box.set('Cleared by a doctor');
      hook().reason.act();
      await settled();
      const withReason = [
        { op: 'add-option', mealIndex: 1, override: { reason: 'Cleared by a doctor' } },
      ];
      expect(last().ops).toEqual(withReason);
      last().fail(new ApiError(422, 'SOLVER_FAILED', 'x'));
      await settled();
      hook().again('1');
      await settled();
      expect(m.sent).toHaveLength(3);
      expect(last().ops).toEqual(withReason);
    });
    const leavePage = () => {
      hook().hide();
      unmount();
      hook();
    };
    it('is not asked for once the page was left', async () => {
      await planner();
      leavePage();
      last().fail(gate);
      await settled();
      expect(hook().reason.open).toBe(false);
      expect(work()).toMatchObject({ building: null, failed: null });
    });
    it('a typed reason is not sent again once the page was left', async () => {
      (await asked()).set('Cleared by a doctor');
      hook().reason.act();
      await settled();
      leavePage();
      last().fail(new ApiError(422, 'SOLVER_FAILED', 'x'));
      await settled();
      hook().again('1');
      await settled();
      expect(m.sent).toHaveLength(3);
      expect(last().ops).toEqual([{ op: 'add-option', mealIndex: 1 }]);
    });
    it('the reason box shuts with the page', async () => {
      expect((await asked()).open).toBe(true);
      leavePage();
      expect(hook().reason.open).toBe(false);
    });
    it('Cancel gives the focus back to the add button', async () => {
      (await asked()).close();
      hook();
      expect(hook().reason.open).toBe(false);
      expect(page.querySelector).toHaveBeenLastCalledWith('[data-add="1"]');
    });
  });
  it('Undo removes it and goes back to the option before it; an edit ends the offer', async () => {
    await planner();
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
  it('offers no Undo for the first option of an empty meal: a meal keeps one', async () => {
    meal = lunch(0);
    await planner();
    last().ok(made(1));
    await settled();
    hook();
    meal = lunch(1);
    hook();
    expect(spies.choose).toHaveBeenCalledWith('1', '1.1');
    expect(work()).toMatchObject({ building: null, undo: null });
    hook();
    expect(page.querySelector).toHaveBeenLastCalledWith(
      '[data-meal="1"] :is([aria-pressed="true"],.op)',
    );
  });
  it('leaving the page ends the offer to undo and an old failure', async () => {
    await planner();
    last().ok(made(3));
    await settled();
    hook();
    meal = lunch(3);
    hook();
    expect(work().undo).not.toBeNull();
    hook().hide();
    expect(work().undo).toBeNull();
    meal = lunch(2);
    await planner();
    last().fail(new ApiError(422, 'SOLVER_FAILED', 'x'));
    await settled();
    hook().hide();
    expect(work().failed).toBeNull();
  });
  it('a lost answer is said and the plan is read again, so an option that did land shows', async () => {
    await planner();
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
    await planner();
    last().fail(new ApiError(422, 'SOLVER_FAILED', 'x'));
    await settled();
    hook();
    expect(page.querySelector).toHaveBeenLastCalledWith('[data-meal="1"] .fail5 button');
    expect(segment.focus).toHaveBeenCalledOnce();
  });
  it('"Check again" after a lost answer reads the plan and never asks for a second option', async () => {
    await planner();
    last().fail(new ApiError(503, 'INTERNAL', 'x'));
    await settled();
    hook().again('1');
    expect(m.sent).toHaveLength(1);
    expect(spies.refetch).toHaveBeenCalledTimes(2);
    expect(work()).toMatchObject({ failed: null, add: 'C' });
  });
  it('an Undo with no clear answer is never sent again: the next option would go', async () => {
    await planner();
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
    await planner();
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
    await planner();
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
  it('a build is let go when another draft takes over the page', async () => {
    await planner();
    planId = 'p2';
    hook();
    expect(work()).toMatchObject({ building: null, held: false });
  });
  it('a plan published elsewhere is loaded again with no failure left behind', async () => {
    await planner();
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
  it('saves waiting changes first, says so, and does not start when that save fails (O787)', async () => {
    waiting.count = 2;
    expect(hook().choice.savedFirst).toBe('Your 2 unsaved changes are saved first.');
    waiting.first.mockResolvedValue(null);
    await planner();
    expect(waiting.first).toHaveBeenCalledOnce();
    expect(m.sent).toHaveLength(0);
    expect(work()).toMatchObject({ building: null, add: 'C' });
  });
  it('at 50 changes building it yourself waits and says why; the planner does not (O799, O819)', async () => {
    waiting.isFull = true;
    hook().show('1');
    hook().choice.self();
    expect(spies.build).not.toHaveBeenCalled();
    expect(waiting.explain).toHaveBeenCalledOnce();
    await planner();
    expect(m.sent).toHaveLength(1);
  });
});

describe('removing an option (17.8, O783)', () => {
  it('asks first; then the option now in its place is chosen, the sheet closes and nothing is sent', () => {
    meal = lunch(3);
    hook().remove.show('1.2');
    expect(hook().remove).toMatchObject({ open: true, title: 'Remove Lunch option B?' });
    hook().remove.act();
    expect(waiting.removeOption).toHaveBeenCalledExactlyOnceWith({ mealIndex: 1, option: 2 });
    expect(m.sent).toHaveLength(0);
    expect(spies.choose).toHaveBeenCalledWith('1', '1.2');
    expect(spies.leave).toHaveBeenCalledOnce();
    hook();
    expect(page.querySelector).toHaveBeenLastCalledWith(
      '[data-meal="1"] :is([aria-pressed="true"],.op)',
    );
    expect(segment.focus).toHaveBeenCalledOnce();
    expect(hook().remove.open).toBe(false);
  });
  it('the last one removed chooses the one before it', () => {
    hook().remove.show('1.2');
    hook().remove.act();
    expect(spies.choose).toHaveBeenCalledWith('1', '1.1');
  });
  it("never a meal's only option", () => {
    meal = lunch(1);
    hook().remove.show('1.1');
    expect(hook().remove.open).toBe(false);
  });
  it('one that is not taken explains itself and chooses nothing', () => {
    waiting.removeOption.mockReturnValue(false);
    hook().remove.show('1.2');
    hook().remove.act();
    expect(waiting.explain).toHaveBeenCalledOnce();
    expect(spies.choose).not.toHaveBeenCalled();
  });
  it.each([
    ['another draft took over the page', () => (planId = 'p2')],
    ['the options moved behind it', () => (meal = lunch(3))],
    ['the changed plan is not drawn yet', () => (outdated = true)],
  ])('takes nothing when %s, and says so', (_, change) => {
    hook().remove.show('1.2');
    change();
    hook().remove.act();
    expect(waiting.removeOption).not.toHaveBeenCalled();
    expect(hook().remove).toMatchObject({
      open: true,
      moved: true,
      error: 'This plan was changed somewhere else, so it was loaded again.',
    });
  });
});
