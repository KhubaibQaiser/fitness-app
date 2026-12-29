import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, type PlanCheck, type PlanItem, type PlanWithItems } from '@gymos/contracts';
import { commit, render, resetRuntime, unmount } from '../../glass-deck/fake-react-test-runtime';
import { clearKeptValues } from '../shell/kept-values';

type Sent = {
  body: Record<string, unknown>;
  ok: (answer: unknown) => Promise<void>;
  fail: (cause: Error) => Promise<void>;
};
const m = vi.hoisted(() => ({
  checks: [] as Sent[],
  saves: [] as Sent[],
  coach: 'coach-1',
  write: vi.fn(),
}));
const settled = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

vi.mock('react', async () => (await import('../../glass-deck/fake-react-test-runtime')).fakeReact);
vi.mock('@gymos/platform', () => ({
  isWeb: false,
  storage: { getItem: () => '1', setItem: m.write },
}));
vi.mock('../../api', () => {
  const sender = (sent: Sent[]) => () => ({
    mutateAsync: (body: Record<string, unknown>) =>
      new Promise((resolve, reject) =>
        sent.push({
          body,
          ok: (answer) => (resolve(answer), settled()),
          fail: (cause) => (reject(cause), settled()),
        }),
      ),
  });
  return {
    useCheckPlan: sender(m.checks),
    useEditPlan: sender(m.saves),
    useMe: () => ({ data: { userId: m.coach } }),
  };
});

const { usePlanDeckChanges } = await import('./use-plan-deck-changes');

const G = { name: 'g', grams: 1, step: 10, max: null, maxGrams: null };
const item = (id: string, over: Partial<PlanItem> = {}) =>
  ({
    id,
    day: 1,
    mealIndex: 0,
    mealSlot: 'breakfast',
    foodId: `food-${id}`,
    portionGrams: 100,
    unit: G,
    amount: 100,
    macros: { kcal: 260, proteinG: 1, fatG: 1, carbsG: 1 },
    position: 0,
    ...over,
  }) as PlanItem;
const NO_DRIFT = {
  options: [],
  allergens: { conflicts: [] },
  ruleConflicts: [],
} as unknown as PlanCheck['drift'];
const pageOf = (...items: PlanItem[]) =>
  ({ plan: { id: 'p1' }, items, meals: [], drift: NO_DRIFT }) as unknown as PlanCheck &
    PlanWithItems;
const saved = pageOf(item('a'), item('b', { position: 1 }));
const SHOWN = [
  { id: 'a', foodId: 'food-a', portionGrams: 100 },
  { id: 'b', foodId: 'food-b', portionGrams: 100 },
];
const food = (id: string) => ({ id, name: id, unit: G });
const AT = { mealIndex: 0, mealSlot: 'breakfast' as const, option: 1 };
const reload = vi.fn(() => Promise.resolve(saved));
const moved = vi.fn();
const savedAfterAll = vi.fn();

const hook = () => {
  const model = render(() =>
    usePlanDeckChanges({
      clientId: 'c1',
      saved,
      readAt: 0,
      reload,
      settle: () => Promise.resolve(),
      landed: () => undefined,
      moved,
      savedAfterAll,
    }),
  );
  commit();
  return model;
};
const last = (sent: Sent[]): Sent => {
  const one = sent.at(-1);
  if (one === undefined) throw new Error('nothing sent');
  return one;
};
const lost = new TypeError('Failed to fetch');
const refusal = (foodId: string) =>
  new ApiError(422, 'ALLERGEN_CONFLICT', 'x', `allergen=peanut, foodId=${foodId}`);

beforeEach(() => {
  unmount();
  resetRuntime();
  clearKeptValues();
  m.checks.length = 0;
  m.saves.length = 0;
  m.coach = 'coach-1';
  reload.mockClear();
  moved.mockClear();
  savedAfterAll.mockClear();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('the check of the waiting changes (O791)', () => {
  it('sends the whole list with the plan as last saved, and draws the answer', async () => {
    hook().setAmount('a', 110, G);
    expect(last(m.checks).body).toEqual({
      planId: 'p1',
      ops: [{ op: 'set-portion', itemId: 'a', portionGrams: 110 }],
      shown: SHOWN,
    });
    expect(hook()).toMatchObject({ count: 1, check: 'out', page: saved });
    const answer = pageOf(item('a', { portionGrams: 110, amount: 110 }), item('b'));
    await last(m.checks).ok(answer);
    expect(hook()).toMatchObject({ check: 'idle', page: answer });
    expect(m.saves).toHaveLength(0);
  });
  it('quick taps: one check at a time, then only the newest list, and an old answer draws nothing', async () => {
    hook().setAmount('a', 110, G);
    hook().setAmount('a', 120, G);
    hook().setAmount('a', 130, G);
    expect(m.checks).toHaveLength(1);
    await last(m.checks).ok(pageOf(item('a', { portionGrams: 110 }), item('b')));
    expect(hook().page).toEqual(saved);
    expect(m.checks).toHaveLength(2);
    expect(last(m.checks).body.ops).toMatchObject([{ portionGrams: 130 }]);
  });
  it('a food the check refuses is not taken, and what waited before stays', async () => {
    hook().setAmount('b', 120, G);
    await last(m.checks).ok(pageOf(item('a'), item('b', { portionGrams: 120 })));
    hook().swap('a', food('nut'));
    await last(m.checks).fail(refusal('nut'));
    expect(hook()).toMatchObject({
      count: 1,
      failure: null,
      notTaken: { foodId: 'nut', allergen: 'peanut' },
    });
    expect(last(m.checks).body.ops).toMatchObject([{ itemId: 'b' }]);
  });
  it('the only change refused leaves nothing waiting', async () => {
    hook().add(AT, food('nut'), 100);
    await last(m.checks).fail(refusal('nut'));
    expect(hook()).toMatchObject({ count: 0, page: null, notTaken: { foodId: 'nut' } });
    expect(m.checks).toHaveLength(1);
  });
  it('a check with no answer keeps the change; "Try again" checks, and Save still works', async () => {
    hook().setAmount('a', 110, G);
    await last(m.checks).fail(lost);
    expect(hook()).toMatchObject({ count: 1, check: 'failed' });
    hook().checkAgain();
    expect(m.checks).toHaveLength(2);
    await last(m.checks).fail(lost);
    void hook().save();
    expect(m.saves).toHaveLength(1);
  });
  it('a plan changed somewhere else is said, and takes no more changes (O788)', async () => {
    hook().setAmount('a', 110, G);
    await last(m.checks).fail(new ApiError(409, 'PLAN_CHANGED', 'x'));
    expect(hook().failure).toEqual({ kind: 'moved' });
    expect(hook().setAmount('a', 120, G)).toBe(false);
  });
  it('a plan that is no longer a draft is read again and the changes go (1.5)', async () => {
    hook().setAmount('a', 110, G);
    await last(m.checks).fail(new ApiError(422, 'PLAN_NOT_EDITABLE', 'x'));
    expect(hook().count).toBe(0);
    expect(reload).toHaveBeenCalledOnce();
    expect(moved).toHaveBeenCalledExactlyOnceWith(1);
  });
});

describe('the swap of a food that is not saved yet (O794)', () => {
  it('waits for the check, then sends the unrounded energy it gave', async () => {
    hook().add(AT, food('rice'), 100);
    expect(hook().canSwap('new-1')).toBe(false);
    expect(hook().swap('new-1', food('potato'))).toBe(false);
    const macros = { kcal: 259.73, proteinG: 1, fatG: 1, carbsG: 1 };
    await last(m.checks).ok(
      pageOf(item('a'), item('b'), item('t', { foodId: 'rice', position: 2, macros })),
    );
    expect(hook().canSwap('new-1')).toBe(true);
    hook().swap('new-1', food('potato'));
    expect(last(m.checks).body.ops).toMatchObject([{ foodId: 'potato', kcal: 259.73 }]);
    expect(hook().canSwap('new-1')).toBe(false);
  });
  it('a saved food can always be swapped', () => {
    expect(hook().canSwap('a')).toBe(true);
  });
});

describe('the last food of an option', () => {
  it('stays, and nothing is sent, also when the other food is refused after all', async () => {
    hook().removeFood('a');
    await last(m.checks).ok(pageOf(item('b')));
    expect(hook().canRemove('b')).toBe(false);
    expect(hook().removeFood('b')).toBe(false);
    hook().add(AT, food('nut'), 100);
    expect(hook().removeFood('b')).toBe(false);
    await last(m.checks).fail(refusal('nut'));
    expect(last(m.checks).body.ops).toEqual([{ op: 'remove', itemId: 'a' }]);
  });
  it('goes once the check has taken another food', async () => {
    hook().removeFood('a');
    await last(m.checks).ok(pageOf(item('b')));
    hook().add(AT, food('rice'), 100);
    await last(m.checks).ok(pageOf(item('b'), item('t', { foodId: 'rice', position: 2 })));
    expect(hook().removeFood('b')).toBe(true);
  });
});

describe('at most 50 changes (O792)', () => {
  it('takes no 51st change, while a food in the list still changes', () => {
    for (let i = 0; i < 50; i += 1) expect(hook().add(AT, food(`f${i}`), 100)).toBe(true);
    expect(hook().add(AT, food('one-more'), 100)).toBe(false);
    expect(hook().setAmount('a', 110, G)).toBe(false);
    expect(hook().setAmount('new-1', 110, G)).toBe(true);
    expect(hook().count).toBe(50);
  });
});

describe('the save', () => {
  const change = async () => {
    hook().setAmount('a', 110, G);
    await last(m.checks).ok(pageOf(item('a', { portionGrams: 110 }), item('b')));
  };
  it('sends every change at once with the plan as last saved, then nothing waits', async () => {
    await change();
    const done = hook().save();
    expect(hook().isSaving).toBe(true);
    expect(hook().setAmount('a', 120, G)).toBe(false);
    void hook().save();
    expect(m.saves).toHaveLength(1);
    expect(last(m.saves).body).toEqual({
      planId: 'p1',
      ops: [{ op: 'set-portion', itemId: 'a', portionGrams: 110 }],
      shown: SHOWN,
      idempotencyKey: expect.any(String) as string,
    });
    const now = pageOf(item('a', { portionGrams: 110 }), item('b'));
    await last(m.saves).ok(now);
    expect(await done).toEqual(now);
    expect(hook()).toMatchObject({ count: 0, isSaving: false, failure: null });
  });
  it('failed save, then a check, then Try again sends the same key; a changed list a new one', async () => {
    hook().setAmount('a', 110, G);
    await last(m.checks).fail(lost);
    const done = hook().save();
    await last(m.saves).fail(lost);
    expect(await done).toBeNull();
    expect(hook()).toMatchObject({ count: 1, failure: { kind: 'unreached' }, isKept: true });
    hook().checkAgain();
    await last(m.checks).ok(pageOf(item('a'), item('b')));
    void hook().save();
    expect(last(m.saves).body.idempotencyKey).toBe(m.saves[0]?.body.idempotencyKey);
    await last(m.saves).fail(lost);
    hook().setAmount('a', 120, G);
    expect(hook().failure).toBeNull();
    void hook().save();
    expect(last(m.saves).body.idempotencyKey).not.toBe(m.saves[0]?.body.idempotencyKey);
  });
  it('makes a new key after an hour', async () => {
    const clock = vi.spyOn(Date, 'now').mockReturnValue(0);
    await change();
    void hook().save();
    await last(m.saves).fail(lost);
    clock.mockReturnValue(3_600_000);
    void hook().save();
    expect(last(m.saves).body.idempotencyKey).not.toBe(m.saves[0]?.body.idempotencyKey);
    clock.mockRestore();
  });
  it('a refused food says where it stands on screen, and everything stays', async () => {
    hook().swap('a', food('nut'));
    await last(m.checks).ok(pageOf(item('a', { foodId: 'nut' }), item('b')));
    void hook().save();
    await last(m.saves).fail(refusal('nut'));
    expect(hook()).toMatchObject({
      count: 1,
      failure: {
        kind: 'refused',
        foodId: 'nut',
        allergen: 'peanut',
        at: { id: 'a', mealIndex: 0, option: 1 },
      },
    });
  });
  it('a first try that was saved after all counts as saved, once the plan is read again', async () => {
    await change();
    const done = hook().save();
    await last(m.saves).fail(new ApiError(409, 'ALREADY_SAVED', 'x'));
    expect(await done).toEqual(saved);
    expect(reload).toHaveBeenCalledOnce();
    expect(hook()).toMatchObject({ count: 0, failure: null });
  });
  it('with nothing waiting there is nothing to send', async () => {
    expect(await hook().save()).toEqual(saved);
    expect(m.saves).toHaveLength(0);
  });
});

describe('a save that arrived without an answer, then another change', () => {
  const own = pageOf(item('a', { portionGrams: 110, amount: 110 }), item('b'));
  const elsewhere = new ApiError(409, 'PLAN_CHANGED', 'x');
  const loseAnswer = async () => {
    hook().setAmount('a', 110, G);
    await last(m.checks).ok(own);
    void hook().save();
    await last(m.saves).fail(lost);
    hook().setAmount('b', 120, G);
  };
  const newer = [{ op: 'set-portion', itemId: 'b', portionGrams: 120 }];
  it('the own save, asked for again with its key, becomes the base; the newer change waits', async () => {
    await loseAnswer();
    await last(m.checks).fail(elsewhere);
    expect(m.saves).toHaveLength(2);
    expect(m.saves[1]?.body).toEqual(m.saves[0]?.body);
    await last(m.saves).ok(own);
    expect(hook()).toMatchObject({ count: 1, failure: null });
    expect(last(m.checks).body).toMatchObject({
      ops: newer,
      shown: [{ id: 'a', portionGrams: 110 }, { id: 'b' }],
    });
  });
  it('really changed by somebody else: the repeat is refused, and the page says so', async () => {
    await loseAnswer();
    await last(m.checks).fail(elsewhere);
    await last(m.saves).fail(elsewhere);
    expect(hook()).toMatchObject({ count: 2, failure: { kind: 'moved' } });
  });
  it('a first save the server refuses that way is not asked for again', async () => {
    hook().setAmount('a', 110, G);
    await last(m.checks).ok(own);
    void hook().save();
    await last(m.saves).fail(elsewhere);
    expect(m.saves).toHaveLength(1);
    expect(hook()).toMatchObject({ count: 1, failure: { kind: 'moved' }, isSaving: false });
  });
  it('own save, then somebody else: the next check says so', async () => {
    await loseAnswer();
    await last(m.checks).fail(elsewhere);
    await last(m.saves).ok(own);
    await last(m.checks).fail(elsewhere);
    expect(m.saves).toHaveLength(2);
    expect(hook()).toMatchObject({ count: 1, failure: { kind: 'moved' } });
  });
  it('no answer to the repeat keeps everything, and "Try again" asks once more', async () => {
    await loseAnswer();
    await last(m.checks).fail(elsewhere);
    await last(m.saves).fail(lost);
    expect(hook()).toMatchObject({ count: 2, check: 'failed', failure: null });
    hook().checkAgain();
    await last(m.checks).fail(elsewhere);
    await last(m.saves).ok(own);
    expect(hook().count).toBe(1);
  });
  it('"Save" pressed before the check answered saves the newer change too', async () => {
    await loseAnswer();
    const done = hook().save();
    await last(m.saves).fail(elsewhere);
    await last(m.saves).ok(own);
    expect(m.saves).toHaveLength(4);
    expect(last(m.saves).body.ops).toEqual(newer);
    await last(m.saves).ok(saved);
    expect(await done).toEqual(saved);
    expect(hook().count).toBe(0);
  });
  it('nothing newer: the plan is saved and nothing waits', async () => {
    hook().setAmount('a', 110, G);
    await last(m.checks).fail(lost);
    void hook().save();
    await last(m.saves).fail(lost);
    hook().checkAgain();
    await last(m.checks).fail(elsewhere);
    await last(m.saves).ok(own);
    expect(hook()).toMatchObject({ count: 0, failure: null });
  });
});

describe('what is kept after a failed save (O746)', () => {
  const leaveAndReturn = () => {
    unmount();
    resetRuntime();
    hook();
    return hook();
  };
  const failSave = async () => {
    hook().setAmount('a', 110, G);
    await last(m.checks).ok(pageOf(item('a', { portionGrams: 110 }), item('b')));
    void hook().save();
    await last(m.saves).fail(lost);
  };
  it('the list, its answer, its failure and its key come back', async () => {
    await failSave();
    expect(leaveAndReturn()).toMatchObject({ count: 1, failure: { kind: 'unreached' } });
    void hook().save();
    expect(last(m.saves).body.idempotencyKey).toBe(m.saves[0]?.body.idempotencyKey);
  });
  it('with what was changed after the failure', async () => {
    await failSave();
    hook().setAmount('b', 120, G);
    expect(leaveAndReturn().count).toBe(2);
  });
  it('a failure that comes after the coach left is kept too', async () => {
    hook().setAmount('a', 110, G);
    void hook().save();
    unmount();
    resetRuntime();
    await last(m.saves).fail(lost);
    hook();
    expect(hook()).toMatchObject({ count: 1, failure: { kind: 'unreached' } });
  });
  it('nothing without a failed save, after a save that worked, or after a discard', async () => {
    hook().setAmount('a', 110, G);
    expect(leaveAndReturn().count).toBe(0);
    await failSave();
    void hook().save();
    await last(m.saves).ok(saved);
    expect(leaveAndReturn().count).toBe(0);
    await failSave();
    hook().discard();
    expect(leaveAndReturn().count).toBe(0);
  });
  it('another coach sees nothing of it, on this page or on return', async () => {
    await failSave();
    m.coach = 'coach-2';
    expect(hook().count).toBe(0);
    expect(leaveAndReturn().count).toBe(0);
  });
  it('writes nothing on the device', async () => {
    await failSave();
    expect(m.write).not.toHaveBeenCalled();
  });
});
