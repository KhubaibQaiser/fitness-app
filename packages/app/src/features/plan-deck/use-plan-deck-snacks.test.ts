import { onlineManager } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, type PlanWithItems } from '@gymos/contracts';
import { commit, render, resetRuntime, unmount } from '../../glass-deck/fake-react-test-runtime';
import { PLAN_MOVED } from './plan-deck-draft';
import type { PlanDeckSaveModel } from './use-plan-deck-save';

type Sent = { body: object; ok: (made: unknown) => void; fail: (cause: unknown) => void };
const m = vi.hoisted(() => ({ added: [] as Sent[], removed: [] as Sent[] }));
const sends = (to: Sent[]) => () => ({
  mutateAsync: (body: object) =>
    new Promise((resolve, reject) => to.push({ body, ok: resolve, fail: reject })),
});

vi.mock('react', async () => (await import('../../glass-deck/fake-react-test-runtime')).fakeReact);
vi.mock('../../api', () => ({ useAddSnack: sends(m.added), useRemoveSnack: sends(m.removed) }));

const { usePlanDeckMealCount } = await import('./use-plan-deck-meal-count');
const { usePlanDeckSnacks } = await import('./use-plan-deck-snacks');

const planOf = (mealCount: 3 | 4 | 5 | null, id = 'p1') =>
  ({
    plan: { id, status: 'DRAFT', mealCount, targets: { kcal: 2544 } },
    items: [{ id: `i-${mealCount}`, foodId: 'f1', portionGrams: 50 }],
    meals: [],
  }) as unknown as PlanWithItems;
const spies = { say: vi.fn(), notify: vi.fn(), refetch: vi.fn(), replaced: vi.fn() };
const saved = { items: [{ id: 'saved', foodId: 'f1', portionGrams: 60 }] };
const save = {
  count: 0,
  isSaving: false,
  isReading: false,
  first: vi.fn((): Promise<object | null> => Promise.resolve(saved)),
};
const shown = [{ id: 'saved', foodId: 'f1', portionGrams: 60 }];
let isByKeyboard = false;
const target = { focus: vi.fn(), matches: () => isByKeyboard, scrollIntoView: vi.fn() };
const page = { querySelector: vi.fn((_at: string) => target) };
let plan: PlanWithItems = planOf(4);
let outdated = false;
let isBuilding = false;
const hook = () => {
  const model = render(() =>
    usePlanDeckSnacks({
      clientId: 'c1',
      plan,
      mealCount: usePlanDeckMealCount(plan),
      save: save as unknown as PlanDeckSaveModel,
      outdated,
      isBuilding,
      page: { current: page as unknown as HTMLElement },
      covered: () => false,
      ...spies,
    }),
  );
  commit();
  return model;
};
const settled = () => new Promise((resolve) => setTimeout(resolve, 0));
const last = (sent: Sent[]): Sent => {
  const call = sent.at(-1);
  if (call === undefined) throw new Error('nothing sent');
  return call;
};
const adding = async () => {
  hook().add();
  await settled();
};
const failsWith = async (cause: unknown) => {
  await adding();
  last(m.added).fail(cause);
  await settled();
  return hook();
};
const drawn = (next: 3 | 4 | 5) => {
  plan = planOf(next);
  hook();
  hook();
  return hook();
};
const made = (mealIndex: number, empty = false, notResized: object[] = []) => ({
  ...planOf(5),
  snack: { mealIndex, empty },
  notResized,
});
const gate = new ApiError(403, 'BLOCKED_REQUIRES_OVERRIDE', 'x', 'MEDICAL_RESTRICTION');

beforeEach(() => {
  resetRuntime();
  m.added.length = 0;
  m.removed.length = 0;
  plan = planOf(4);
  outdated = false;
  isBuilding = false;
  isByKeyboard = false;
  target.scrollIntoView.mockClear();
  Object.assign(save, { count: 0, isSaving: false, isReading: false });
  save.first.mockClear();
  page.querySelector.mockClear();
  for (const spy of Object.values(spies)) spy.mockClear();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  onlineManager.setOnline(true);
  vi.restoreAllMocks();
});

describe('"Add a snack": when it is there', () => {
  it.each([
    [3, true],
    [4, true],
    [5, false],
    [null, false],
  ] as const)('a draft of %s meals: %s', (mealCount, isThere) => {
    plan = planOf(mealCount);
    expect(hook().canAdd).toBe(isThere);
  });
  it('not on a live plan', () => {
    plan = planOf(4);
    plan.plan.status = 'PUBLISHED';
    expect(hook().canAdd).toBe(false);
  });
});

describe('adding a snack', () => {
  it('waits while something else is changing the plan', async () => {
    isBuilding = true;
    expect(hook()).toMatchObject({ canAdd: true, isWaiting: true });
    await adding();
    isBuilding = false;
    save.isSaving = true;
    await adding();
    expect(save.first).not.toHaveBeenCalled();
    expect(m.added).toHaveLength(0);
  });
  it('saves what waits first, then sends the plan it saved; the card waits in place', async () => {
    await adding();
    expect(save.first).toHaveBeenCalledTimes(1);
    expect(last(m.added).body).toEqual({ planId: 'p1', mealCount: 4, shown });
    const now = hook();
    expect(now.card).toEqual({ kind: 'making', about: '204' });
    expect(now).toMatchObject({ isHeld: true, canAdd: false });
    expect(page.querySelector).toHaveBeenCalledWith('.sn-c .stage-l');
  });
  it('a save that did not go through adds nothing', async () => {
    save.first.mockResolvedValueOnce(null);
    await adding();
    expect(m.added).toHaveLength(0);
    expect(hook().card).toBeNull();
  });
  it('one at a time', async () => {
    await adding();
    await adding();
    expect(m.added).toHaveLength(1);
  });
  it('ends when the new plan is on the page: the page starts again, the line and the words say what is left', async () => {
    await adding();
    last(m.added).ok(made(3, false, [{}, {}]));
    await settled();
    expect(hook().card).toEqual({ kind: 'making', about: '204' });
    const now = drawn(5);
    expect(now.card).toBeNull();
    expect(now.isHeld).toBe(false);
    expect(spies.replaced).toHaveBeenCalledTimes(1);
    expect(spies.say).toHaveBeenCalledWith(
      'Snack added in the afternoon. The first snack is now the morning snack. 2 options could not be refitted.',
    );
    expect(now.line).toEqual({
      text: '2 options could not be refitted. They kept their amounts and are marked out of range.',
      warn: true,
    });
    expect(page.querySelector).toHaveBeenLastCalledWith(
      '[data-meal="3"] :is([aria-pressed="true"],.op,.fail5 button)',
    );
  });
  it('the line goes with the next change', async () => {
    await adding();
    last(m.added).ok(made(3, false, [{}]));
    await settled();
    drawn(5);
    save.count = 1;
    expect(hook().line).toBeNull();
    save.count = 0;
    plan = planOf(5);
    expect(hook().line).toBeNull();
  });
});

describe('a client who needs a reason (O810)', () => {
  it('asks for it, sends it once, and asks again the next time', async () => {
    plan = planOf(3);
    const asked = await failsWith(gate);
    expect(asked.card).toBeNull();
    expect(asked.reason).toMatchObject({
      open: true,
      line: 'A snack is not added by itself for a client with a medical restriction. Your reason is kept in the audit log.',
      actLabel: 'Override and add',
    });
    expect(console.error).not.toHaveBeenCalled();
    asked.reason.set('Cleared by a doctor');
    hook().reason.act();
    await settled();
    expect(last(m.added).body).toEqual({
      planId: 'p1',
      mealCount: 3,
      shown,
      reason: 'Cleared by a doctor',
    });
    last(m.added).ok(made(2));
    await settled();
    drawn(4);
    await failsWith(gate);
    expect(hook().reason.value).toBe('');
  });
  it('Cancel gives the focus back to "Add a snack"', async () => {
    const asked = await failsWith(gate);
    asked.reason.close();
    hook();
    expect(hook().reason.open).toBe(false);
    expect(page.querySelector).toHaveBeenLastCalledWith('[data-add-snack]');
  });
  it('"Try again" after a failure keeps the reason that was given', async () => {
    const asked = await failsWith(gate);
    asked.reason.set('Cleared by a doctor');
    hook().reason.act();
    await settled();
    last(m.added).fail(new ApiError(422, 'OTHER', 'x'));
    await settled();
    hook().again();
    await settled();
    expect(last(m.added).body).toMatchObject({ reason: 'Cleared by a doctor' });
  });
});

describe('a snack that was not added', () => {
  it('the card says so in place and tries again', async () => {
    onlineManager.setOnline(false);
    const failed = await failsWith(new TypeError('Failed to fetch'));
    expect(failed.card).toEqual({
      kind: 'failed',
      title: "Couldn't add the snack",
      line: "Couldn't reach the server. Nothing was added.",
    });
    expect(failed).toMatchObject({ isHeld: false, canAdd: false });
    expect(spies.refetch).not.toHaveBeenCalled();
    failed.again();
    await settled();
    expect(m.added).toHaveLength(2);
    expect(hook().card).toMatchObject({ kind: 'making' });
  });
  it('no answer: the plan is read again, and a snack that did arrive ends the card', async () => {
    const failed = await failsWith(new TypeError('Failed to fetch'));
    expect(failed.card).toMatchObject({ title: 'The snack may not have been added' });
    expect(spies.refetch).toHaveBeenCalledTimes(1);
    expect(drawn(5).card).toBeNull();
  });
  it('trying again when it had arrived only reads the plan, with no word about another place', async () => {
    await failsWith(new TypeError('Failed to fetch'));
    await failsWith(new ApiError(409, 'PLAN_CHANGED', 'x'));
    expect(spies.refetch).toHaveBeenCalledTimes(2);
    expect(spies.notify).not.toHaveBeenCalledWith(PLAN_MOVED);
  });
  it('a plan changed somewhere else is read again, and the page says so', async () => {
    const moved = await failsWith(new ApiError(409, 'PLAN_CHANGED', 'x'));
    expect(moved.card).toBeNull();
    expect(spies.refetch).toHaveBeenCalledTimes(1);
    expect(spies.notify).toHaveBeenLastCalledWith(PLAN_MOVED);
  });
});

describe('removing a snack', () => {
  const ask = () => {
    plan = planOf(5);
    hook().remove.show({ mealIndex: 1, name: 'Morning snack' });
    return hook().remove;
  };
  const act = async () => {
    hook().remove.act();
    await settled();
  };
  it('asks first, naming the snack; Keep sends nothing', async () => {
    expect(ask()).toMatchObject({ open: true, title: 'Remove the morning snack?', busy: false });
    hook().remove.keep();
    expect(hook().remove.open).toBe(false);
    await settled();
    expect(m.removed).toHaveLength(0);
  });
  it('one snack is "this snack"', () => {
    hook().remove.show({ mealIndex: 2, name: 'Snack' });
    expect(hook().remove.title).toBe('Remove this snack?');
  });
  it('saves first, waits in the question, then shuts with the new plan', async () => {
    ask();
    await act();
    expect(last(m.removed).body).toEqual({ planId: 'p1', mealCount: 5, mealIndex: 1, shown });
    expect(hook().remove).toMatchObject({ open: true, busy: true });
    hook().remove.keep();
    expect(hook().remove.open).toBe(true);
    last(m.removed).ok({ ...planOf(4), notResized: [{}] });
    await settled();
    const now = drawn(4);
    expect(now.remove.open).toBe(false);
    expect(spies.replaced).toHaveBeenCalledTimes(1);
    expect(spies.say).toHaveBeenCalledWith(
      'Morning snack removed. 1 option could not be refitted.',
    );
    expect(now.line?.text).toContain('1 option could not be refitted.');
    expect(page.querySelector).toHaveBeenLastCalledWith('[data-add-snack]');
  });
  it.each([
    [true, 1],
    [false, 0],
  ])('focus by keyboard (%s) brings "Add a snack" into view', async (byKeyboard, times) => {
    isByKeyboard = byKeyboard;
    ask();
    await act();
    last(m.removed).ok({ ...planOf(4), notResized: [] });
    await settled();
    drawn(4);
    expect(target.scrollIntoView).toHaveBeenCalledTimes(times);
  });
  it('pressed again while it runs, it sends one request', async () => {
    ask();
    await act();
    await act();
    expect(m.removed).toHaveLength(1);
  });
  it('a late failure says nothing once another plan is shown', async () => {
    ask();
    await act();
    plan = planOf(4, 'p2');
    hook();
    spies.notify.mockClear();
    spies.refetch.mockClear();
    last(m.removed).fail(new ApiError(422, 'SNACK_NOT_FOUND', 'x'));
    await settled();
    expect(spies.notify).not.toHaveBeenCalled();
    expect(spies.refetch).not.toHaveBeenCalled();
  });
  it('a late failure says nothing from the press that starts a new draft', async () => {
    ask();
    await act();
    hook().newStart();
    spies.notify.mockClear();
    spies.refetch.mockClear();
    last(m.removed).fail(new ApiError(422, 'SNACK_NOT_FOUND', 'x'));
    await settled();
    expect(spies.notify).not.toHaveBeenCalled();
    expect(spies.refetch).not.toHaveBeenCalled();
  });
  it('holds the page while it runs, also after the coach left, and lets go when it fails', async () => {
    ask();
    expect(hook().isWaiting).toBe(false);
    await act();
    expect(hook()).toMatchObject({ isWaiting: true, isHeld: false });
    hook().hide();
    expect(hook().isWaiting).toBe(true);
    last(m.removed).fail(new ApiError(422, 'OTHER', 'x'));
    await settled();
    expect(hook().isWaiting).toBe(false);
  });
  it('a failure stays in the question and can be tried again', async () => {
    onlineManager.setOnline(false);
    ask();
    await act();
    last(m.removed).fail(new TypeError('Failed to fetch'));
    await settled();
    expect(hook().remove).toMatchObject({
      open: true,
      busy: false,
      failure: {
        words: "The snack wasn't removed: couldn't reach the server.",
        isUnsure: false,
        attempt: 1,
      },
    });
    await act();
    expect(m.removed).toHaveLength(2);
  });
  it('a plan changed somewhere else shuts the question and is read again', async () => {
    ask();
    await act();
    last(m.removed).fail(new ApiError(422, 'SNACK_NOT_FOUND', 'x'));
    await settled();
    expect(hook().remove.open).toBe(false);
    expect(spies.refetch).toHaveBeenCalledTimes(1);
    expect(spies.notify).toHaveBeenLastCalledWith(PLAN_MOVED);
  });
  it('a save that did not go through shuts the question: the bar says why', async () => {
    save.first.mockResolvedValueOnce(null);
    ask();
    await act();
    expect(m.removed).toHaveLength(0);
    expect(hook().remove.open).toBe(false);
  });
});

it('leaving the page forgets the line, the failure and the questions', async () => {
  await failsWith(new ApiError(422, 'OTHER', 'x'));
  hook().hide();
  expect(hook()).toMatchObject({ card: null, line: null, canAdd: true });
});

describe('an answer that comes after the coach left the page', () => {
  const leave = () => {
    hook().hide();
    unmount();
    hook();
  };
  it('a reason that is needed is not asked for', async () => {
    await adding();
    leave();
    last(m.added).fail(gate);
    await settled();
    expect(hook()).toMatchObject({ card: null, canAdd: true, reason: { open: false } });
  });
  it('a reason that was typed is not sent again', async () => {
    (await failsWith(gate)).reason.set('Cleared by a doctor');
    hook().reason.act();
    await settled();
    leave();
    last(m.added).fail(new ApiError(422, 'OTHER', 'x'));
    await settled();
    hook().again();
    await settled();
    expect(m.added).toHaveLength(3);
    expect(last(m.added).body).not.toHaveProperty('reason');
  });
  it('the reason box shuts with the page', async () => {
    expect((await failsWith(gate)).reason.open).toBe(true);
    leave();
    expect(hook().reason.open).toBe(false);
  });
});
