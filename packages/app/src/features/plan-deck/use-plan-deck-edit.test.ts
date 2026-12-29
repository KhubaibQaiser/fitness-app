import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  type Food,
  type PlanItem,
  type PlanOp,
  type PortionUnit,
} from '@gymos/contracts';
import { commit, render, resetRuntime, unmount } from '../../glass-deck/fake-react-test-runtime';
import { NO_CHANGES } from './plan-deck-changes';
import type { PlanDeckMeal, PlanDeckSheet, PlanDeckSheetRow } from './plan-deck-view';
import type { PlanDeckSaveModel } from './use-plan-deck-save';

type Sent = { planId: string; ops: PlanOp[]; ok: () => void; fail: (cause: unknown) => void };
type Renewed = { at: unknown; ok: () => void; fail: (cause: unknown) => void };
const m = vi.hoisted(() => ({ sent: [] as Sent[], renewed: [] as Renewed[] }));

vi.mock('react', async () => (await import('../../glass-deck/fake-react-test-runtime')).fakeReact);
vi.mock('../../api', () => ({
  useRegenerateMeal: () => ({
    mutateAsync: (at: unknown) =>
      new Promise<void>((resolve, reject) => m.renewed.push({ at, ok: resolve, fail: reject })),
  }),
  useEditPlan: () => ({
    mutateAsync: ({ planId, ops }: { planId: string; ops: PlanOp[] }) =>
      new Promise<void>((resolve, reject) =>
        m.sent.push({ planId, ops, ok: resolve, fail: reject }),
      ),
  }),
}));

const { usePlanDeckEdit } = await import('./use-plan-deck-edit');

const unit: PortionUnit = { name: 'g', grams: 1, step: 10, max: null, maxGrams: null };
const rice = {
  id: 'i1',
  name: 'Rice',
  kcal: 130,
  amount: 100,
  unit,
  allergen: null,
};
const dal = { id: 'i2', name: 'Dal', kcal: 90, amount: 80, unit, allergen: null };
const sheetOf = (rows: PlanDeckSheetRow[] = [rice, dal]): PlanDeckSheet => ({
  title: 'Lunch, option B',
  hint: null,
  rows,
  total: { tone: 'in', text: 'In range', kcal: 1220 },
  edit: { mealIndex: 1, mealSlot: 'lunch', option: 2, letter: 'B', only: false, blocked: {} },
});
const chicken = {
  id: 'f9',
  name: 'chicken breast',
  unit: { name: 'fillet', grams: 120, step: 1, max: 2, maxGrams: 240 },
} as unknown as Food;

const itemsOf = (rows: readonly { id: string; amount: number }[], over = {}) =>
  rows.map((r) => ({
    id: r.id,
    foodId: `f-${r.id}`,
    foodName: r.id === 'i1' ? 'rice' : 'dal',
    portionGrams: r.amount,
    mealIndex: 1,
    day: 2,
    ...over,
  })) as unknown as PlanItem[];

const say = vi.fn();
const reload = vi.fn();
const reopen = vi.fn();
const back = vi.fn();
let sheet = sheetOf();
let items = itemsOf([rice, dal]);
const swaps = new Map<string, boolean>();
const waiting = {
  count: 0,
  isFull: false,
  isSaving: false,
  isReading: false,
  check: 'idle' as PlanDeckSaveModel['check'],
  failure: null as PlanDeckSaveModel['failure'],
  notTaken: null as PlanDeckSaveModel['notTaken'],
  list: NO_CHANGES,
  isMoved: vi.fn(() => false),
  first: vi.fn((): Promise<{ items: PlanItem[] } | null> => Promise.resolve({ items })),
  setAmount: vi.fn(() => true),
  swap: vi.fn(() => true),
  add: vi.fn(() => true),
  removeFood: vi.fn(() => true),
  canSwap: vi.fn((id: string) => swaps.get(id) ?? true),
  canRemove: vi.fn(() => true),
  canRemoveOption: vi.fn(() => true),
  explain: vi.fn(),
  checkAgain: vi.fn(),
};
const save = waiting as unknown as PlanDeckSaveModel;
let checking = false;
let stale = false;
let outdated = false;
let isHeld = false;
const leave = vi.fn();
const edited = vi.fn();
const added = vi.fn();
let optionKey = '1.2';
let planId = 'p1';
const hook = () => {
  const model = render(() =>
    usePlanDeckEdit({
      clientId: 'c1',
      planId,
      save,
      optionKey,
      sheet,
      checking,
      stale,
      outdated,
      isHeld,
      refusedLine: ({ allergen }) => `Contains ${allergen}.`,
      leave,
      meal: { name: 'Lunch', aimKcal: '890' },
      edited,
      added,
      say,
      reload,
      reopen,
      back,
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
const lost = new TypeError('Failed to fetch');
const refusal = (code: string) => new ApiError(409, code, 'x');

beforeEach(() => {
  resetRuntime();
  m.sent.length = 0;
  sheet = sheetOf();
  items = itemsOf([rice, dal]);
  Object.assign(waiting, {
    count: 0,
    isFull: false,
    isSaving: false,
    isReading: false,
    check: 'idle',
    failure: null,
    notTaken: null,
    list: NO_CHANGES,
  });
  swaps.clear();
  for (const value of Object.values(waiting)) if (vi.isMockFunction(value)) value.mockClear();
  waiting.isMoved.mockReturnValue(false);
  for (const take of [waiting.setAmount, waiting.swap, waiting.add, waiting.removeFood])
    take.mockReturnValue(true);
  waiting.first.mockImplementation(() => Promise.resolve({ items }));
  checking = false;
  stale = false;
  outdated = false;
  isHeld = false;
  m.renewed.length = 0;
  optionKey = '1.2';
  planId = 'p1';
  for (const spy of [say, reload, reopen, edited, added, leave]) spy.mockClear();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

const TARGET = { mealIndex: 1, mealSlot: 'lunch', option: 2 };
const FULL = () => Object.assign(waiting, { isFull: true, count: 50 });

describe('an amount step (O783)', () => {
  it('goes into the list and sends nothing', () => {
    hook().step(rice, 1);
    expect(waiting.setAmount).toHaveBeenCalledExactlyOnceWith('i1', 110, unit);
    expect(edited).toHaveBeenCalledOnce();
    expect(m.sent).toHaveLength(0);
  });
  it('says the new total only once the check has answered', () => {
    hook().step(rice, 1);
    waiting.check = 'out';
    hook();
    expect(say).not.toHaveBeenCalled();
    waiting.check = 'idle';
    sheet = { ...sheetOf(), total: { tone: 'off', text: 'Over by 7%', kcal: 1300 } };
    hook();
    expect(say).toHaveBeenCalledWith(
      'Rice 110\u00a0g. Option total 1,300 kilocalories, out of range.',
    );
  });
  it('says no total when the check has no answer', () => {
    hook().step(rice, 1);
    waiting.check = 'failed';
    hook();
    expect(say).toHaveBeenLastCalledWith('Rice 110\u00a0g.');
  });
  it('a food whose amount the server has not said yet takes no step', () => {
    hook().step({ ...rice, amount: null }, 1);
    expect(waiting.setAmount).not.toHaveBeenCalled();
  });
  it('a step that is not taken explains itself', () => {
    waiting.setAmount.mockReturnValue(false);
    hook().step(rice, 1);
    expect(waiting.explain).toHaveBeenCalledOnce();
    expect(edited).not.toHaveBeenCalled();
  });
  it.each(['isSaving', 'isReading'] as const)('nothing is taken while %s', (busy) => {
    waiting[busy] = true;
    const edit = hook();
    edit.step(rice, 1);
    edit.remove(rice);
    edit.startAdd();
    edit.startSwap(rice);
    edit.fit();
    edit.newMeal();
    expect(edit.waits).toBe(true);
    expect(hook().pick).toBeNull();
    expect(waiting.setAmount).not.toHaveBeenCalled();
    expect(waiting.removeFood).not.toHaveBeenCalled();
    expect(waiting.first).not.toHaveBeenCalled();
  });
});

describe('swap, remove and add (O783)', () => {
  it('a swap goes into the list and bumps the option on the page', () => {
    hook().startSwap(rice);
    hook().choose(chicken);
    expect(hook().pick).toBeNull();
    expect(waiting.swap).toHaveBeenCalledExactlyOnceWith('i1', chicken);
    expect(say).toHaveBeenCalledWith('Food swapped.');
    expect(hook().bump).toEqual({ optionKey: '1.2', n: 1 });
  });
  it('removes a food, never the only one', () => {
    hook().remove(dal);
    expect(waiting.removeFood).toHaveBeenCalledExactlyOnceWith('i2');
    expect(hook().refocus.current).toBe('done');
    sheet = sheetOf([rice]);
    hook().remove(rice);
    expect(waiting.removeFood).toHaveBeenCalledOnce();
  });
  it('adds a food to this option at its first serving', () => {
    hook().startAdd();
    hook().choose(chicken);
    expect(waiting.add).toHaveBeenCalledExactlyOnceWith(TARGET, chicken, 1);
    expect(added).toHaveBeenCalledWith('1.2');
    expect(say).toHaveBeenCalledWith('Chicken breast, 1\u00a0fillet, added to option B.');
  });
  it('the first food of an option built by hand needs no search opened before', () => {
    sheet = sheetOf([]);
    hook().choose(chicken);
    expect(waiting.add).toHaveBeenCalledExactlyOnceWith(TARGET, chicken, 1);
    expect(added).toHaveBeenCalledWith('1.2');
  });
  it('sends nothing once another draft took over the page', () => {
    sheet = sheetOf([]);
    stale = true;
    hook().choose(chicken);
    expect(waiting.add).not.toHaveBeenCalled();
    expect(hook().notice).toContain('changed somewhere else');
  });
  it('a food goes to the option its search was opened for', () => {
    hook().startAdd();
    optionKey = '0.1';
    hook().choose(chicken);
    expect(waiting.add).toHaveBeenCalledWith(TARGET, chicken, 1);
  });
  it('a search left open while another draft took over the page takes nothing and says so', () => {
    hook().startAdd();
    planId = 'p9';
    hook().choose(chicken);
    expect(waiting.add).not.toHaveBeenCalled();
    expect(hook().notice).toContain('changed somewhere else');
  });
  it('a food the check refuses is said where the coach is, with no total after it', () => {
    hook().step(rice, 1);
    waiting.notTaken = { foodId: 'f9', allergen: 'peanut', title: 'x' };
    hook();
    expect(hook().notice).toBe('Contains peanut.');
    expect(say).not.toHaveBeenCalled();
  });
});

describe('50 waiting changes (O799, O819)', () => {
  it('a food outside the list takes no change; one inside it keeps the kinds it has', () => {
    FULL();
    waiting.list = {
      ...NO_CHANGES,
      saved: { i1: [{ amount: 110, grams: 110 }] },
    };
    const edit = hook();
    expect([edit.can(rice, 'step'), edit.can(dal, 'step'), edit.can(dal, 'swap')]).toEqual([
      true,
      false,
      false,
    ]);
    edit.startSwap(dal);
    edit.startAdd();
    expect(waiting.explain).toHaveBeenCalledTimes(2);
    expect(hook().pick).toBeNull();
  });
  it('the amount of a saved food that was swapped waits, its Swap does not', () => {
    FULL();
    waiting.list = {
      ...NO_CHANGES,
      saved: { i1: [{ swap: { id: 'f9', name: 'chicken breast', unit } }] },
    };
    const edit = hook();
    expect(edit.amountWaits(rice)).toBe(true);
    expect(edit.can(rice, 'swap')).toBe(true);
    expect(edit.amountWaits(dal)).toBe(false);
  });
  it('the Swap of a food whose amount changed waits, its amount does not (O826)', () => {
    FULL();
    waiting.list = { ...NO_CHANGES, saved: { i1: [{ amount: 110, grams: 110 }] } };
    const edit = hook();
    expect([edit.swapWaits(rice), edit.amountWaits(rice)]).toEqual([true, false]);
    expect(edit.can(rice, 'step')).toBe(true);
    expect(edit.swapWaits(dal)).toBe(false);
  });
  it('what the planner does is not held: it saves first', async () => {
    FULL();
    hook().fit();
    await settled();
    expect(waiting.first).toHaveBeenCalledOnce();
    expect(m.sent).toHaveLength(1);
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
    await settled();
    expect(renewed().at).toEqual({
      planId: 'p1',
      day: 2,
      mealIndex: 1,
      shown: [
        { id: 'i1', foodId: 'f-i1' },
        { id: 'i2', foodId: 'f-i2' },
      ],
    });
    expect(hook().waits).toBe(true);
    hook().remove(dal);
    expect(waiting.removeFood).not.toHaveBeenCalled();
    renewed().ok();
    await settled();
    expect(hook().waits).toBe(false);
    expect(hook().bump).toEqual({ optionKey: '1.2', n: 1 });
  });
  it('asks for the focus back on its button, so "Try again" never loses it', async () => {
    hook().newMeal();
    await settled();
    expect(hook().refocus.current).toBe('new');
  });
  it('says why it could not, and that nothing changed', async () => {
    hook().newMeal();
    await settled();
    renewed().fail(refusal('SOLVER_FAILED'));
    await settled();
    expect(hook().renew?.error).toBe(
      "The allowed foods can't reach about 890 kcal for lunch inside the portion limits. Nothing was changed.",
    );
    hook().closed();
    expect(hook().renew).toBeNull();
  });
  it('a failure stays with its own plan: a newer draft never shows it (662-1)', async () => {
    const meal = { name: 'Lunch', options: [{ key: '1.2', letter: 'B', sheet }], add: null };
    const failedIn = () => hook().failedIn(meal as unknown as PlanDeckMeal);
    hook().newMeal();
    await settled();
    planId = 'p2';
    hook();
    renewed().fail(refusal('SOLVER_FAILED'));
    await settled();
    expect(hook().renew).toBeNull();
    expect(failedIn()).toBeNull();
    expect(reopen).not.toHaveBeenCalled();
    planId = 'p1';
    expect(hook().renew?.error).toContain('Nothing was changed.');
    expect(failedIn()).toContain('Nothing was changed.');
  });
  it('a failure after the page was left opens no sheet, also when the coach is back (662-1)', async () => {
    hook().newMeal();
    await settled();
    unmount();
    hook();
    renewed().fail(refusal('SOLVER_FAILED'));
    await settled();
    expect(reopen).not.toHaveBeenCalled();
    hook().newMeal();
    await settled();
    renewed().fail(refusal('SOLVER_FAILED'));
    await settled();
    expect(reopen).toHaveBeenCalledExactlyOnceWith('1.2');
  });
  it('never says nothing changed when the try after a lost answer is turned away', async () => {
    hook().newMeal();
    await settled();
    renewed().fail(lost);
    await settled();
    hook().newMeal();
    await settled();
    renewed().fail(refusal('RATE_LIMITED'));
    await settled();
    expect(hook().renew?.error).toBe(
      'Something went wrong, so the meal may have changed. Check it before you try again.',
    );
  });
  it('with no clear answer it never says nothing changed, and reads the plan again', async () => {
    hook().newMeal();
    await settled();
    renewed().fail(lost);
    await settled();
    expect(hook().renew?.error).toBe(
      'The connection dropped, so the meal may have changed. Check it before you try again.',
    );
    expect(reload).toHaveBeenCalledOnce();
  });
});

describe('fitting the amounts (17.7 B, O504)', () => {
  const fit = { op: 'fit-amounts', mealIndex: 1, option: 2 };
  const outOfReach = new ApiError(422, 'FIT_FAILED', 'x', 'reason=TARGET_OUT_OF_REACH');
  it('sends the foods shown, waits, then says the new total and moves focus to Done', async () => {
    hook().fit();
    await settled();
    expect(sent(0).ops).toEqual([
      {
        ...fit,
        shown: [
          { id: 'i1', foodId: 'f-i1' },
          { id: 'i2', foodId: 'f-i2' },
        ],
      },
    ]);
    expect(hook()).toMatchObject({ waits: true, fitting: { error: null } });
    hook().fit();
    await settled();
    hook().remove(dal);
    expect(m.sent).toHaveLength(1);
    sent(0).ok();
    await settled();
    hook();
    expect(hook()).toMatchObject({ waits: false, fitting: null });
    expect(hook().refocus.current).toBe('done');
    expect(say).toHaveBeenCalledExactlyOnceWith(
      'Amounts fitted. Option total 1,220 kilocalories, in range.',
    );
  });
  it('starts from the plan the save before it made (O787)', async () => {
    waiting.first.mockResolvedValue({ items: itemsOf([rice]) });
    hook().fit();
    await settled();
    expect(sent(0).ops).toMatchObject([{ ...fit, shown: [{ id: 'i1', foodId: 'f-i1' }] }]);
  });
  it.each([
    ['fit the amounts', () => hook().fit()],
    ['a new meal', () => hook().newMeal()],
  ])('does not start when that save fails, and shows the page: %s', async (_name, start) => {
    waiting.first.mockResolvedValue(null);
    start();
    await settled();
    expect([m.sent.length, m.renewed.length]).toEqual([0, 0]);
    expect(leave).toHaveBeenCalledOnce();
    expect(hook().waits).toBe(false);
  });
  it('says why it could not, and that nothing changed; closing forgets it', async () => {
    hook().fit();
    await settled();
    sent(0).fail(outOfReach);
    await settled();
    expect(hook().fitting?.error).toBe(
      "These foods can't reach about 890 kcal for lunch inside the portion limits. Nothing was changed.",
    );
    expect(hook().refocus.current).toBe('fit');
    hook().closed();
    expect(hook().fitting).toBeNull();
  });
  it('names the food that is in the option twice (O664)', async () => {
    hook().fit();
    await settled();
    sent(0).fail(new ApiError(422, 'FIT_FAILED', 'x', 'reason=DUPLICATE_FOOD, foodId=f-i1'));
    await settled();
    expect(hook().fitting?.error).toBe(
      'Rice is in this option twice. Remove one, then fit the amounts. Nothing was changed.',
    );
  });
  it.each([
    ['an amount', () => hook().step(rice, 1)],
    ['a removed food', () => hook().remove(dal)],
    ['a new meal', () => hook().newMeal()],
    [
      'another food',
      () => {
        hook().startAdd();
        hook().choose(chicken);
      },
    ],
  ])('the line goes when another edit starts: %s', async (_name, change) => {
    hook().fit();
    await settled();
    sent(0).fail(outOfReach);
    await settled();
    expect(hook().fitting?.error).toEqual(expect.any(String));
    change();
    await settled();
    expect(hook().fitting).toBeNull();
  });
  it('after a lost answer it reads the plan again and never says nothing changed', async () => {
    hook().fit();
    await settled();
    sent(0).fail(lost);
    await settled();
    expect(reload).toHaveBeenCalledOnce();
    expect(hook().fitting?.error).toBe(
      'The connection dropped, so the meal may have changed. Check it before you try again.',
    );
  });
  it('a plan changed somewhere else is loaded again', async () => {
    hook().fit();
    await settled();
    sent(0).fail(refusal('PLAN_CHANGED'));
    await settled();
    expect(reload).toHaveBeenCalledOnce();
    expect(hook().fitting).toBeNull();
  });
});

describe('a food for an option that moved to another number', () => {
  const others = [
    { ...rice, id: 'x1' },
    { ...dal, id: 'x2' },
  ];
  it.each([
    ['the changed plan is not drawn yet', () => (outdated = true)],
    ['another option is drawn in its place', () => (sheet = sheetOf(others))],
  ])('a search that was already open takes nothing when %s', (_, change) => {
    hook().startAdd();
    change();
    hook().choose(chicken);
    expect(waiting.add).not.toHaveBeenCalled();
    expect(hook()).toMatchObject({
      pick: null,
      notice: 'This plan was changed somewhere else, so it was loaded again.',
    });
    expect(hook().refocus.current).toBe('add');
  });
  it('the coach changing the same option meanwhile holds nothing back', () => {
    hook().startAdd();
    sheet = sheetOf([dal]);
    hook().choose(chicken);
    expect(waiting.add).toHaveBeenCalledOnce();
  });
});

describe('a new meal for a client who needs a reason (O825)', () => {
  const gate = new ApiError(403, 'BLOCKED_REQUIRES_OVERRIDE', 'x', 'UNDER_16');
  const asked = async () => {
    hook().newMeal();
    await settled();
    m.renewed.at(-1)?.fail(gate);
    await settled();
    return hook().reason;
  };
  beforeEach(() => {
    back.mockClear();
    leave.mockClear();
  });
  it('the reason box takes the place of the option, then the meal is built with the reason', async () => {
    const box = await asked();
    expect(leave).toHaveBeenCalledTimes(1);
    expect(hook().renew).toBeNull();
    expect(box).toMatchObject({
      open: true,
      line: 'A new meal is not built by itself for a client under 16. Your reason is kept in the audit log.',
      actLabel: 'Override and build',
    });
    box.set('Cleared by a doctor');
    hook().reason.act();
    await settled();
    expect(back).toHaveBeenCalledWith('1.2');
    expect(m.renewed.at(-1)?.at).toMatchObject({ day: 2, reason: 'Cleared by a doctor' });
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    m.renewed.at(-1)?.fail(new ApiError(422, 'SOLVER_FAILED', 'x'));
    await settled();
    hook().newMeal();
    await settled();
    expect(m.renewed).toHaveLength(3);
    expect(m.renewed.at(-1)?.at).toMatchObject({ reason: 'Cleared by a doctor' });
  });
  const leavePage = () => {
    hook().closed();
    hook().leaveReason();
    unmount();
    hook();
  };
  it('is not asked for once the page was left', async () => {
    hook().newMeal();
    await settled();
    leavePage();
    m.renewed.at(-1)?.fail(gate);
    await settled();
    expect(hook().reason.open).toBe(false);
    expect(hook()).toMatchObject({ renew: null, waits: false });
  });
  it('a typed reason is not sent again once the page was left', async () => {
    (await asked()).set('Cleared by a doctor');
    hook().reason.act();
    await settled();
    leavePage();
    m.renewed.at(-1)?.fail(new ApiError(422, 'SOLVER_FAILED', 'x'));
    await settled();
    hook().newMeal();
    await settled();
    expect(m.renewed).toHaveLength(3);
    expect(m.renewed.at(-1)?.at).not.toHaveProperty('reason');
  });
  it('Cancel goes back to the option and sends nothing', async () => {
    (await asked()).close();
    expect(back).toHaveBeenCalledWith('1.2');
    expect(hook().reason.open).toBe(false);
    expect(m.renewed).toHaveLength(1);
  });
});

it('while a snack is added or removed, nothing in an option can be changed', () => {
  isHeld = true;
  const now = hook();
  expect(now.waits).toBe(true);
  expect(now.can(rice, 'step')).toBe(false);
  now.step(rice, 1);
  now.remove(rice);
  now.startAdd();
  now.choose(chicken);
  expect(hook().pick).toBeNull();
  for (const take of [waiting.setAmount, waiting.removeFood, waiting.add])
    expect(take).not.toHaveBeenCalled();
});
it('says when the planner is making a meal or fitting the amounts', async () => {
  expect(hook().isPlanning).toBe(false);
  hook().fit();
  await settled();
  expect(hook().isPlanning).toBe(true);
});
