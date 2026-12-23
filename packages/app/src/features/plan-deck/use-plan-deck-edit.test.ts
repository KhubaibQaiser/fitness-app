import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, type Food, type PlanOp } from '@gymos/contracts';
import { commit, render, resetRuntime } from '../../glass-deck/fake-react-test-runtime';
import type { PlanDeckSheet } from './plan-deck-view';

type Sent = { ops: PlanOp[]; ok: () => void; fail: (cause: unknown) => void };
type Renewed = { at: unknown; ok: () => void; fail: (cause: unknown) => void };
const m = vi.hoisted(() => ({ sent: [] as Sent[], renewed: [] as Renewed[] }));

vi.mock('react', async () => (await import('../../glass-deck/fake-react-test-runtime')).fakeReact);
vi.mock('../../api', () => ({
  useRegenerateMeal: () => ({
    mutateAsync: (at: unknown) =>
      new Promise<void>((resolve, reject) => m.renewed.push({ at, ok: resolve, fail: reject })),
  }),
  usePatchPlan: () => ({
    mutateAsync: (ops: PlanOp[]) =>
      new Promise<void>((resolve, reject) => m.sent.push({ ops, ok: resolve, fail: reject })),
  }),
}));

const { usePlanDeckEdit } = await import('./use-plan-deck-edit');

const rice = { id: 'i1', name: 'Rice', kcal: 130, grams: 100, allergen: null };
const dal = { id: 'i2', name: 'Dal', kcal: 90, grams: 80, allergen: null };
const sheetOf = (rows = [rice, dal]): PlanDeckSheet => ({
  title: 'Lunch, option B',
  hint: null,
  rows,
  total: { tone: 'in', text: 'In range', kcal: 1220 },
  edit: { mealIndex: 1, mealSlot: 'lunch', option: 2, letter: 'B', only: false, blocked: {} },
});
const chicken = {
  id: 'f9',
  name: 'chicken breast',
  servingUnits: [{ grams: 120 }],
} as unknown as Food;

const say = vi.fn();
const reload = vi.fn();
const reopen = vi.fn();
const edited = vi.fn();
const added = vi.fn();
let sheet = sheetOf();
let checking = false;
const hook = () => {
  const model = render(() =>
    usePlanDeckEdit({
      clientId: 'c1',
      planId: 'p1',
      optionKey: '1.2',
      sheet,
      meal: { name: 'Lunch', aimKcal: '890' },
      checking,
      say,
      reload,
      reopen,
      edited,
      added,
    }),
  );
  commit();
  return model;
};
const settled = () => new Promise((resolve) => setTimeout(resolve, 0));
const sent = (at: number): Sent => {
  const call = m.sent[at];
  if (call === undefined) throw new Error(`no save ${at}`);
  return call;
};
const refusal = (code: string) => new ApiError(409, code, 'x');

beforeEach(() => {
  resetRuntime();
  m.sent.length = 0;
  m.renewed.length = 0;
  sheet = sheetOf();
  checking = false;
  for (const spy of [say, reload, reopen, edited, added]) spy.mockClear();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('an amount step (5.8, 7.4)', () => {
  it('shows at once; steps made while a save runs go out as one save of the last amount', async () => {
    hook().step(rice, 1);
    expect(hook().amountOf(rice)).toBe(110);
    hook().step(rice, 1);
    hook().step(rice, 1);
    expect(hook().amountOf(rice)).toBe(130);
    expect(m.sent).toHaveLength(1);
    expect(sent(0).ops).toEqual([{ op: 'set-portion', itemId: 'i1', portionGrams: 110 }]);
    sent(0).ok();
    await settled();
    expect(m.sent).toHaveLength(2);
    expect(sent(1).ops).toEqual([{ op: 'set-portion', itemId: 'i1', portionGrams: 130 }]);
    sent(1).ok();
    await settled();
    expect(m.sent).toHaveLength(2);
    expect(hook().saveOf(rice)).toBeNull();
  });
  it('says the new total only once the range check has answered', async () => {
    hook().step(rice, 1);
    sent(0).ok();
    await settled();
    checking = true;
    hook();
    expect(say).not.toHaveBeenCalled();
    checking = false;
    sheet = {
      ...sheetOf(),
      total: { tone: 'off', text: 'Over by 7%', kcal: 1300 },
    };
    hook();
    expect(say).toHaveBeenCalledWith('Rice 110 g. Option total 1,300 kilocalories, out of range.');
  });
  it('a failed save keeps the amount, says so, reopens a closed sheet and tries again', async () => {
    hook().step(rice, -1);
    sent(0).fail(new TypeError('Failed to fetch'));
    await settled();
    expect(hook().amountOf(rice)).toBe(90);
    expect(hook().saveOf(rice)?.error).toBe('Not saved: the connection dropped.');
    expect(reopen).toHaveBeenCalledWith('1.2');
    hook().saveOf(rice)?.retry?.();
    expect(hook().saveOf(rice)?.error).toBeNull();
    expect(sent(1).ops).toEqual([{ op: 'set-portion', itemId: 'i1', portionGrams: 90 }]);
  });
  it('a plan that is no longer a draft is loaded again, with nothing left unsaved on screen', async () => {
    hook().step(rice, 1);
    sent(0).fail(refusal('PLAN_NOT_EDITABLE'));
    await settled();
    expect(reload).toHaveBeenCalledOnce();
    expect(hook().amountOf(rice)).toBe(100);
    expect(hook().saveOf(rice)).toBeNull();
  });
});

describe('swap, remove and add', () => {
  it('a swap keeps the food row locked until it is saved, then bumps the option on the page', async () => {
    hook().startSwap(rice);
    hook().choose(chicken);
    expect(hook().pick).toBeNull();
    expect(sent(0).ops).toEqual([{ op: 'swap', itemId: 'i1', foodId: 'f9' }]);
    hook().step(rice, 1);
    hook().remove(dal);
    expect(m.sent).toHaveLength(1);
    sent(0).ok();
    await settled();
    expect(say).toHaveBeenCalledWith('Food swapped.');
    expect(hook().bump).toEqual({ optionKey: '1.2', n: 1 });
  });
  it('an amount save that ends during a swap leaves the swap busy', async () => {
    hook().step(rice, 1);
    hook().startSwap(rice);
    hook().choose(chicken);
    sent(0).ok();
    await settled();
    expect(hook().reshaping).toBe(true);
  });
  it('a refused allergen says why and offers no retry', async () => {
    hook().startSwap(rice);
    hook().choose(chicken);
    sent(0).fail(refusal('ALLERGEN_CONFLICT'));
    await settled();
    expect(hook().saveOf(rice)).toEqual({
      kind: 'swap',
      error: 'Not saved: this food holds an allergen the client must avoid.',
      retry: null,
    });
  });
  it('removes a food, never the only one', () => {
    hook().remove(dal);
    expect(sent(0).ops).toEqual([{ op: 'remove', itemId: 'i2' }]);
    sheet = sheetOf([rice]);
    resetRuntime();
    hook().remove(rice);
    expect(m.sent).toHaveLength(1);
  });
  it('adds a food to this option at its first serving, and keeps its row when the save fails', async () => {
    hook().startAdd();
    hook().choose(chicken);
    expect(sent(0).ops).toEqual([
      {
        op: 'add',
        day: 2,
        mealIndex: 1,
        mealSlot: 'lunch',
        foodId: 'f9',
        portionGrams: 120,
      },
    ]);
    sent(0).fail(new TypeError('Failed to fetch'));
    await settled();
    expect(hook().adding).toMatchObject({
      name: 'Chicken breast',
      grams: 120,
      error: 'Not saved: the connection dropped.',
    });
    hook().adding?.retry?.();
    sent(1).ok();
    await settled();
    expect(hook().adding).toBeNull();
    expect(say).toHaveBeenCalledWith('Chicken breast, 120 g, added to option B. Saved.');
  });
});

describe('a new option built by hand (17.7 B)', () => {
  it('a food picked with no pick open is added, and the page is told which option it made', async () => {
    sheet = sheetOf([]);
    hook().choose(chicken);
    expect(sent(0).ops).toMatchObject([{ op: 'add', day: 2, mealIndex: 1 }]);
    expect(edited).toHaveBeenCalled();
    checking = true;
    sent(0).ok();
    await settled();
    expect(added).toHaveBeenCalledWith('1.2');
    expect(hook().adding?.name).toBe('Chicken breast');
    checking = false;
    sheet = sheetOf([dal]);
    hook();
    expect(hook().adding).toBeNull();
  });
});

describe('a new meal for the option (5.8)', () => {
  const renewed = () => {
    const call = m.renewed.at(-1);
    if (call === undefined) throw new Error('no new meal asked for');
    return call;
  };
  it('locks the foods while it builds, then bumps the option', async () => {
    hook().newMeal();
    expect(renewed().at).toEqual({ day: 2, mealIndex: 1 });
    expect(hook().reshaping).toBe(true);
    hook().remove(dal);
    expect(m.sent).toHaveLength(0);
    renewed().ok();
    await settled();
    expect(hook().reshaping).toBe(false);
    expect(hook().bump).toEqual({ optionKey: '1.2', n: 1 });
  });
  it('says why it could not, and that nothing changed', async () => {
    hook().newMeal();
    renewed().fail(refusal('SOLVER_FAILED'));
    await settled();
    expect(hook().renew?.error).toBe(
      "The allowed foods can't reach about 890 kcal for lunch inside the portion limits. Nothing was changed.",
    );
  });
});
