import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  type Food,
  type PlanItem,
  type PlanOp,
  type PortionUnit,
} from '@gymos/contracts';
import { commit, render, resetRuntime, unmount } from '../../glass-deck/fake-react-test-runtime';
import type { PlanDeckMeal, PlanDeckSheet } from './plan-deck-view';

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
const rice = { id: 'i1', name: 'Rice', kcal: 130, amount: 100, unit, allergen: null };
const dal = { id: 'i2', name: 'Dal', kcal: 90, amount: 80, unit, allergen: null };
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
let sheet = sheetOf();
let items = itemsOf([rice, dal]);
let readAt = 1;
const read = (next: PlanItem[]) => {
  items = next;
  readAt += 1;
  hook();
};
let checking = false;
let stale = false;
let outdated = false;
const confirmed = vi.fn();
const edited = vi.fn();
const added = vi.fn();
let optionKey = '1.2';
let planId = 'p1';
const hook = () => {
  const model = render(() =>
    usePlanDeckEdit({
      clientId: 'c1',
      planId,
      items,
      readAt,
      optionKey,
      sheet,
      checking,
      stale,
      outdated,
      confirmed,
      meal: { name: 'Lunch', aimKcal: '890' },
      edited,
      added,
      say,
      reload,
      reopen,
    }),
  );
  commit();
  return model;
};
const linesIn = (meal: PlanDeckMeal) =>
  hook()
    .failuresIn(meal)
    .map((f) => f.line);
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
  readAt = 1;
  checking = false;
  stale = false;
  outdated = false;
  m.renewed.length = 0;
  optionKey = '1.2';
  planId = 'p1';
  for (const spy of [say, reload, reopen, edited, added, confirmed]) spy.mockClear();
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
    expect(say).toHaveBeenCalledWith(
      'Rice 110\u00a0g. Option total 1,300 kilocalories, out of range.',
    );
  });
  it('a failed save keeps the amount, says so, reopens a closed sheet and tries again', async () => {
    hook().step(rice, -1);
    sent(0).fail(new TypeError('Failed to fetch'));
    await settled();
    expect(hook().amountOf(rice)).toBe(90);
    expect(hook().saveOf(rice)?.error).toBe('The connection dropped, so this may not be saved.');
    expect(reopen).toHaveBeenCalledWith('1.2');
    hook().saveOf(rice)?.retry?.();
    expect(hook().refocus.current).toBe('swap-i1');
    expect(hook().saveOf(rice)?.error).toBeNull();
    expect(sent(1).ops).toEqual([{ op: 'set-portion', itemId: 'i1', portionGrams: 90 }]);
  });
  it.each([
    ['is no longer a draft', 'PLAN_NOT_EDITABLE'],
    ['was edited at the same moment', 'PLAN_CHANGED'],
  ])('a plan that %s is loaded again, with nothing left unsaved on screen', async (_, code) => {
    hook().step(rice, 1);
    sent(0).fail(refusal(code));
    await settled();
    expect(reload).toHaveBeenCalledOnce();
    expect(hook().amountOf(rice)).toBe(100);
    expect(hook().saveOf(rice)).toBeNull();
    expect(hook().notice).toBe('This plan was changed somewhere else, so it was loaded again.');
    hook().closed();
    expect(hook().notice).toBe('');
  });
  it('a household amount moves by its own step and is sent in grams', async () => {
    const yogurt = {
      ...rice,
      amount: 1,
      unit: { name: 'cup', grams: 245, step: 0.25, max: 1.5, maxGrams: 367.5 },
    };
    sheet = sheetOf([yogurt, dal]);
    hook().step(yogurt, 1);
    expect(hook().amountOf(yogurt)).toBe(1.25);
    expect(sent(0).ops).toEqual([{ op: 'set-portion', itemId: 'i1', portionGrams: 306.3 }]);
    sent(0).ok();
    await settled();
    hook();
    expect(say).toHaveBeenLastCalledWith(expect.stringContaining('Rice 1¼\u00a0cups.'));
  });
  it('a food removed while its amount is still being saved: the later amount is never sent', async () => {
    hook().step(rice, 1);
    hook().step(rice, 1);
    hook().remove(rice);
    expect(m.sent.map((s) => s.ops[0]?.op)).toEqual(['set-portion', 'remove']);
    sent(0).ok();
    await settled();
    sent(1).ok();
    await settled();
    expect(m.sent).toHaveLength(2);
    expect(hook().notice).toBe('');
  });
  it('a save that fails after the coach moved on is named on its meal', async () => {
    hook().step(rice, 1);
    optionKey = '2.1';
    sheet = sheetOf([dal]);
    sent(0).fail(lost);
    await settled();
    const option = (letter: string, rows: (typeof rice)[]) => ({
      key: `1.${letter}`,
      letter,
      sheet: sheetOf(rows),
    });
    const meal = (options: object[]) => ({ options, add: null }) as unknown as PlanDeckMeal;
    expect(linesIn(meal([option('A', [dal]), option('B', [rice])]))).toEqual([
      'Option B. The connection dropped, so this may not be saved.',
    ]);
    expect(linesIn(meal([option('A', [dal])]))).toEqual([]);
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
  it('after a swap no amount of the old food is sent or shown, only the server’s (O513)', async () => {
    hook().step(rice, 1);
    hook().step(rice, 1);
    hook().startSwap(rice);
    hook().choose(chicken);
    expect(m.sent.map((call) => call.ops[0]?.op)).toEqual(['set-portion', 'swap']);
    sent(0).ok();
    await settled();
    sent(1).ok();
    await settled();
    expect(m.sent).toHaveLength(2);
    expect(hook().amountOf({ ...rice, amount: 45 })).toBe(45);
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
    expect(hook()).toMatchObject({ unsaved: 1, unsure: 0 });
    expect(hook().saveOf(rice)).toMatchObject({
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
  it('adds a food to this option at its first serving', async () => {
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
        shown: [
          { id: 'i1', foodId: 'f-i1' },
          { id: 'i2', foodId: 'f-i2' },
        ],
      },
    ]);
    sent(0).ok();
    await settled();
    expect(hook().adding).toBeNull();
    expect(say).toHaveBeenCalledWith('Chicken breast, 1\u00a0fillet, added to option B. Saved.');
  });
  it('an add the server refused outright can be sent again', async () => {
    hook().startAdd();
    hook().choose(chicken);
    sent(0).fail(refusal('RATE_LIMITED'));
    await settled();
    expect(hook().adding).toMatchObject({
      name: 'Chicken breast',
      amount: '1\u00a0fillet',
      error: 'Not saved: something went wrong.',
    });
    hook().adding?.retry?.();
    expect(hook().refocus.current).toBe('done');
    sent(1).ok();
    await settled();
    expect(hook().adding).toBeNull();
  });
  it('sends the foods the option had when the search was opened (KHU-103)', () => {
    hook().startAdd();
    read(itemsOf([rice]));
    hook().choose(chicken);
    expect(sent(0).ops).toMatchObject([
      {
        shown: [
          { id: 'i1', foodId: 'f-i1' },
          { id: 'i2', foodId: 'f-i2' },
        ],
      },
    ]);
  });
  it('an add sent again names the foods the option has by then', async () => {
    hook().startAdd();
    hook().choose(chicken);
    sent(0).fail(refusal('RATE_LIMITED'));
    await settled();
    const { retry } = hook().adding ?? {};
    read(itemsOf([rice], { foodId: 'f7' }));
    retry?.();
    expect(sent(1).ops).toMatchObject([{ op: 'add', shown: [{ id: 'i1', foodId: 'f7' }] }]);
  });
  it('the first food of an option built by hand, sent again while an older plan is drawn, still names an empty option', async () => {
    sheet = sheetOf([]);
    items = [];
    hook().choose(chicken);
    sent(0).fail(refusal('RATE_LIMITED'));
    await settled();
    outdated = true;
    read(itemsOf([rice]));
    hook().adding?.retry?.();
    expect(sent(1).ops).toMatchObject([{ op: 'add', shown: [] }]);
  });
  it('names only the foods of its own option', () => {
    items = [
      ...itemsOf([rice]),
      ...itemsOf([dal], { day: 1 }),
      ...itemsOf([{ id: 'i4', amount: 10 }], { mealIndex: 0 }),
    ];
    hook().startAdd();
    hook().choose(chicken);
    expect(sent(0).ops).toMatchObject([{ shown: [{ id: 'i1', foodId: 'f-i1' }] }]);
  });
  it.each([lost, new ApiError(500, 'INTERNAL', 'x')])(
    'an add with no clear answer (%s) is never sent again: the plan is read, and the row goes once the food is there',
    async (cause) => {
      hook().startAdd();
      hook().choose(chicken);
      sent(0).fail(cause);
      await settled();
      expect(hook().adding?.retry).toBeNull();
      expect(hook().adding?.error).toContain('so this may not be saved. Check the option');
      expect(reload).toHaveBeenCalledOnce();
      expect(hook()).toMatchObject({ unsaved: 0, unsure: 1 });
      read([...itemsOf([rice, dal]), ...itemsOf([{ id: 'i3', amount: 120 }], { foodId: 'f9' })]);
      expect(hook().adding).toBeNull();
      expect(hook()).toMatchObject({ unsure: 0 });
    },
  );
  it('the same food that was there before the add does not count as the added one', async () => {
    items = itemsOf([rice, dal], { foodId: 'f9' });
    hook().startAdd();
    hook().choose(chicken);
    sent(0).fail(lost);
    await settled();
    read(itemsOf([rice, dal], { foodId: 'f9' }));
    expect(hook().adding).not.toBeNull();
    expect(hook()).toMatchObject({ unsure: 1 });
  });
  it('a food goes to the option and plan its search was opened for', () => {
    hook().startAdd();
    optionKey = '0.1';
    sheet = {
      ...sheetOf(),
      edit: {
        mealIndex: 0,
        mealSlot: 'breakfast',
        option: 1,
        letter: 'A',
        only: false,
        blocked: {},
      },
    };
    hook().choose(chicken);
    expect(sent(0)).toMatchObject({ planId: 'p1', ops: [{ op: 'add', mealIndex: 1, day: 2 }] });
  });
  it('a search left open while another draft took over the page sends nothing and says so', () => {
    hook().startAdd();
    planId = 'p9';
    hook().choose(chicken);
    expect(m.sent).toHaveLength(0);
    expect(hook().notice).toContain('changed somewhere else');
  });
});

describe('an edit with no clear answer (review of PR 646)', () => {
  const swap = () => {
    hook().startSwap(rice);
    hook().choose(chicken);
  };
  it.each([
    [
      'amount',
      () => hook().step(rice, 1),
      itemsOf([{ ...rice, amount: 110 }, dal]),
      'Rice 110\u00a0g.',
    ],
    ['swap', swap, itemsOf([rice, dal], { foodId: 'f9' }), 'Food swapped.'],
    ['remove', () => hook().remove(rice), itemsOf([dal]), 'Rice removed.'],
  ])('%s: the plan is read again, and a change it holds is saved', async (_, act, after, words) => {
    act();
    sent(0).fail(lost);
    await settled();
    expect(reload).toHaveBeenCalledOnce();
    expect(hook()).toMatchObject({ unsaved: 0, unsure: 1 });
    read(after);
    expect(hook()).toMatchObject({ unsaved: 0, unsure: 0 });
    expect(hook().saveOf(rice)).toBeNull();
    expect(say).toHaveBeenLastCalledWith(expect.stringContaining(words));
  });
  it.each([
    ['amount', () => hook().step(rice, 1)],
    ['swap', swap],
    ['remove', () => hook().remove(rice)],
  ])(
    '%s: a change the plan does not hold stays "may not be saved", never "isn’t"',
    async (_, act) => {
      act();
      sent(0).fail(lost);
      await settled();
      hook();
      read(itemsOf([rice, dal]));
      expect(hook()).toMatchObject({ unsaved: 0, unsure: 1 });
      expect(hook().saveOf(rice)?.error).toBe('The connection dropped, so this may not be saved.');
      hook().saveOf(rice)?.retry?.();
      expect(sent(1).ops).toEqual(sent(0).ops);
      expect(hook()).toMatchObject({ unsure: 0 });
    },
  );
  const swapped = (rest = 'f-i2') =>
    itemsOf([rice, dal]).map((i) => ({ ...i, foodId: i.id === 'i1' ? 'f9' : rest }));
  const searchAfter = async (act: () => void, after: PlanItem[]) => {
    act();
    sent(0).fail(lost);
    await settled();
    hook().startAdd();
    read(after);
    hook().choose(chicken);
    return sent(1).ops;
  };
  it('an open search counts the coach’s own swap once the plan holds it (KHU-103)', async () => {
    expect(await searchAfter(swap, swapped())).toMatchObject([
      {
        op: 'add',
        shown: [
          { id: 'i1', foodId: 'f9' },
          { id: 'i2', foodId: 'f-i2' },
        ],
      },
    ]);
    expect(confirmed).toHaveBeenCalledOnce();
  });
  it('so does a food the coach removed', async () => {
    expect(await searchAfter(() => hook().remove(rice), itemsOf([dal]))).toMatchObject([
      { shown: [{ id: 'i2', foodId: 'f-i2' }] },
    ]);
  });
  it('a change made elsewhere at the same time is still not counted as seen', async () => {
    expect(await searchAfter(swap, swapped('f7'))).toMatchObject([
      { shown: [{ foodId: 'f9' }, { id: 'i2', foodId: 'f-i2' }] },
    ]);
  });
  it('a swap the plan does not hold changes nothing in the open search', async () => {
    expect(await searchAfter(swap, itemsOf([rice, dal], { foodId: 'f7' }))).toMatchObject([
      { shown: [{ foodId: 'f-i1' }, { foodId: 'f-i2' }] },
    ]);
    expect(confirmed).not.toHaveBeenCalled();
  });
  it('another draft holding no such food never counts as a removal that worked', async () => {
    hook().remove(rice);
    sent(0).fail(lost);
    await settled();
    hook();
    planId = 'p9';
    read(itemsOf([{ id: 'i7', amount: 50 }]));
    expect(say).not.toHaveBeenCalled();
    expect(hook()).toMatchObject({ unsaved: 0, unsure: 0 });
  });
  it('a lost add stays counted when its sheet is closed, until the plan is read again (Review K, 646-1)', async () => {
    hook().startAdd();
    hook().choose(chicken);
    sent(0).fail(lost);
    await settled();
    hook().closed();
    expect(hook()).toMatchObject({ unsaved: 0, unsure: 1 });
    read(itemsOf([rice, dal]));
    hook().closed();
    expect(hook()).toMatchObject({ unsaved: 0, unsure: 0 });
  });
  it('a published plan carries no old failure over to its live page', async () => {
    hook().step(rice, 1);
    sent(0).fail(refusal('ALLERGEN_CONFLICT'));
    await settled();
    expect(hook().unsaved).toBe(1);
    hook().clear();
    expect(hook().saveOf(rice)).toBeNull();
    expect(hook().amountOf(rice)).toBe(100);
  });
});

describe('a new option built by hand (17.7 B)', () => {
  it('a food picked with no pick open is added, and the page is told which option it made', async () => {
    sheet = sheetOf([]);
    items = [];
    hook().choose(chicken);
    expect(sent(0).ops).toMatchObject([{ op: 'add', day: 2, mealIndex: 1, shown: [] }]);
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
  it('sends nothing once another draft took over the page', () => {
    sheet = sheetOf([]);
    stale = true;
    hook().choose(chicken);
    expect(m.sent).toHaveLength(0);
    expect(hook().notice).toContain('changed somewhere else');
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
    expect(renewed().at).toEqual({
      planId: 'p1',
      day: 2,
      mealIndex: 1,
      shown: [
        { id: 'i1', foodId: 'f-i1' },
        { id: 'i2', foodId: 'f-i2' },
      ],
    });
    expect(hook().reshaping).toBe(true);
    hook().remove(dal);
    expect(m.sent).toHaveLength(0);
    renewed().ok();
    await settled();
    expect(hook().reshaping).toBe(false);
    expect(hook().bump).toEqual({ optionKey: '1.2', n: 1 });
  });
  it('asks for the focus back on its button, so "Try again" never loses it', () => {
    hook().newMeal();
    expect(hook().refocus.current).toBe('new');
  });
  it('says why it could not, and that nothing changed', async () => {
    hook().newMeal();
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
    const failedIn = () => linesIn(meal as unknown as PlanDeckMeal);
    hook().newMeal();
    planId = 'p2';
    hook();
    renewed().fail(refusal('SOLVER_FAILED'));
    await settled();
    expect(hook().renew).toBeNull();
    expect(failedIn()).toEqual([]);
    expect(reopen).not.toHaveBeenCalled();
    planId = 'p1';
    expect(hook().renew?.error).toContain('Nothing was changed.');
    expect(failedIn()).toEqual([expect.stringContaining('Nothing was changed.')]);
  });
  it('a failed food stays with its own plan too', async () => {
    hook().choose(chicken);
    planId = 'p2';
    sent(0).fail(refusal('RATE_LIMITED'));
    await settled();
    expect(hook().adding).toBeNull();
    planId = 'p1';
    expect(hook().adding?.error).toEqual(expect.any(String));
  });
  it('a failure after the page was left opens no sheet, also when the coach is back (662-1)', async () => {
    hook().newMeal();
    unmount();
    hook();
    renewed().fail(refusal('SOLVER_FAILED'));
    await settled();
    expect(reopen).not.toHaveBeenCalled();
    hook().newMeal();
    renewed().fail(refusal('SOLVER_FAILED'));
    await settled();
    expect(reopen).toHaveBeenCalledExactlyOnceWith('1.2');
  });
  it('never says nothing changed when the try after a lost answer is turned away', async () => {
    hook().newMeal();
    renewed().fail(lost);
    await settled();
    hook().newMeal();
    renewed().fail(refusal('RATE_LIMITED'));
    await settled();
    expect(hook().renew?.error).toBe(
      'Something went wrong, so the meal may have changed. Check it before you try again.',
    );
  });
  it('with no clear answer it never says nothing changed, and reads the plan again', async () => {
    hook().newMeal();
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
    expect(sent(0).ops).toEqual([
      {
        ...fit,
        shown: [
          { id: 'i1', foodId: 'f-i1' },
          { id: 'i2', foodId: 'f-i2' },
        ],
      },
    ]);
    expect(hook()).toMatchObject({ reshaping: true, fitting: { error: null } });
    hook().fit();
    hook().remove(dal);
    expect(m.sent).toHaveLength(1);
    sent(0).ok();
    await settled();
    hook();
    expect(hook()).toMatchObject({ reshaping: false, fitting: null });
    expect(hook().refocus.current).toBe('done');
    expect(say).toHaveBeenCalledExactlyOnceWith(
      'Amounts fitted. Option total 1,220 kilocalories, in range.',
    );
  });
  it('waits for an amount that is still being saved', async () => {
    hook().step(rice, 1);
    expect(hook().fitWaits).toBe(true);
    hook().fit();
    expect(m.sent).toHaveLength(1);
    sent(0).ok();
    await settled();
    hook().fit();
    expect(sent(1).ops[0]).toMatchObject(fit);
  });
  it('an amount that was not saved gives way to the fitted one', async () => {
    hook().step(rice, 1);
    sent(0).fail(refusal('RATE_LIMITED'));
    await settled();
    expect(hook().amountOf(rice)).toBe(110);
    hook().fit();
    sent(1).ok();
    await settled();
    expect(hook().amountOf(rice)).toBe(100);
    expect(hook().saveOf(rice)).toBeNull();
  });
  it('says why it could not, and that nothing changed; closing forgets it', async () => {
    hook().fit();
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
    sent(0).fail(outOfReach);
    await settled();
    expect(hook().fitting?.error).toEqual(expect.any(String));
    change();
    expect(hook().fitting).toBeNull();
  });
  it('after a lost answer it reads the plan again and never says nothing changed', async () => {
    hook().fit();
    sent(0).fail(lost);
    await settled();
    expect(reload).toHaveBeenCalledOnce();
    expect(hook().fitting?.error).toBe(
      'The connection dropped, so the meal may have changed. Check it before you try again.',
    );
  });
  it('a plan changed somewhere else is loaded again', async () => {
    hook().fit();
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
  const moved = 'This plan was changed somewhere else, so it was loaded again.';
  it.each([
    ['the changed plan is not drawn yet', () => (outdated = true)],
    ['another option is drawn in its place', () => (sheet = sheetOf(others))],
  ])('a search that was already open sends nothing when %s', (_, change) => {
    hook().startAdd();
    change();
    hook().choose(chicken);
    expect(m.sent).toHaveLength(0);
    expect(hook()).toMatchObject({ pick: null, adding: null, notice: moved });
    expect(hook().refocus.current).toBe('add');
  });
  it.each([
    ['the changed plan is not drawn yet', () => (outdated = true)],
    [
      'another option is drawn in its place',
      () => {
        sheet = sheetOf(others);
        read(itemsOf(others));
      },
    ],
  ])('Try again sends nothing when %s', async (_, change) => {
    hook().startAdd();
    hook().choose(chicken);
    sent(0).fail(refusal('RATE_LIMITED'));
    await settled();
    const retry = hook().adding?.retry;
    expect(retry).toBeTypeOf('function');
    change();
    hook();
    retry?.();
    expect(m.sent).toHaveLength(1);
    expect(hook()).toMatchObject({ adding: null, notice: moved });
  });
  it("the coach's own new meal takes a food that failed before it with it, and blames nobody", async () => {
    hook().startAdd();
    hook().choose(chicken);
    sent(0).fail(refusal('RATE_LIMITED'));
    await settled();
    expect(hook().adding?.retry).toBeTypeOf('function');
    hook().newMeal();
    m.renewed[0]?.ok();
    await settled();
    sheet = sheetOf(others);
    expect(hook()).toMatchObject({ adding: null, notice: '', unsaved: 0 });
  });
  it('a new meal that fails keeps the food that failed before it', async () => {
    hook().startAdd();
    hook().choose(chicken);
    sent(0).fail(refusal('RATE_LIMITED'));
    await settled();
    hook().newMeal();
    m.renewed[0]?.fail(refusal('SOLVER_FAILED'));
    await settled();
    expect(hook().adding?.retry).toBeTypeOf('function');
  });
  it('the coach changing the same option meanwhile holds nothing back', () => {
    hook().startAdd();
    sheet = sheetOf([dal]);
    hook().choose(chicken);
    expect(m.sent).toHaveLength(1);
  });
  it('the next food of an option built by hand goes on while its first is not drawn', () => {
    sheet = sheetOf([]);
    outdated = true;
    hook().choose(chicken);
    expect(m.sent).toHaveLength(1);
  });
});

describe('the changes that failed while the page was left (ADR-0032, S16)', () => {
  const lunch = () =>
    ({
      name: 'Lunch',
      options: [
        { key: '1.1', letter: 'A', sheet: sheetOf([]) },
        { key: '1.2', letter: 'B', sheet },
      ],
      add: null,
    }) as unknown as PlanDeckMeal;
  const failures = () => hook().failuresIn(lunch());
  const renewed = () => {
    const call = m.renewed.at(-1);
    if (call === undefined) throw new Error('no new meal');
    return call;
  };
  const isBusy = new ApiError(429, 'RATE_LIMITED', 'x');

  it('are each named by the page, the food too when there is more than one', async () => {
    hook().step(rice, 1);
    hook().step(dal, 1);
    hook().newMeal();
    unmount();
    sent(0).fail(isBusy);
    sent(1).fail(lost);
    renewed().fail(isBusy);
    await settled();
    expect(failures().map((f) => f.line)).toEqual([
      'Option B. Rice. Not saved: something went wrong.',
      'Option B. Dal. The connection dropped, so this may not be saved.',
      'Option B. Something went wrong. Nothing was changed.',
    ]);
  });
  it('amounts that could not be fitted are named too', async () => {
    hook().fit();
    unmount();
    sent(0).fail(isBusy);
    await settled();
    optionKey = '2.1';
    expect(failures().map((f) => f.line)).toEqual([
      'Option B. Something went wrong. Nothing was changed.',
    ]);
  });
  it('"Try again" on the page sends the same change again, and its line leaves when it is saved', async () => {
    hook().step(rice, 1);
    unmount();
    sent(0).fail(isBusy);
    await settled();
    failures()[0]?.retry?.();
    expect(m.sent.map((s) => s.ops)).toEqual([sent(0).ops, sent(0).ops]);
    sent(1).ok();
    await settled();
    expect(failures()).toEqual([]);
  });
  it('a new meal is asked for again with the foods the option holds now', async () => {
    hook().newMeal();
    unmount();
    renewed().fail(isBusy);
    await settled();
    read(itemsOf([rice, { ...rice, id: 'i7' }]));
    failures()[0]?.retry?.();
    expect(m.renewed.at(-1)?.at).toMatchObject({
      shown: [
        { id: 'i1', foodId: 'f-i1' },
        { id: 'i7', foodId: 'f-i7' },
      ],
    });
  });
  it('a new meal nobody knows about offers no repeat: the coach looks first', async () => {
    hook().newMeal();
    unmount();
    renewed().fail(lost);
    await settled();
    expect(failures()).toEqual([
      expect.objectContaining({
        line: 'Option B. The connection dropped, so the meal may have changed. Check it before you try again.',
        retry: null,
      }),
    ]);
  });
  it('fitted amounts nobody knows about offer no repeat either', async () => {
    hook().fit();
    unmount();
    sent(0).fail(lost);
    await settled();
    expect(failures()).toEqual([expect.objectContaining({ retry: null })]);
  });
  it('a repeat from the page leaves the focus where the coach is', async () => {
    hook().step(rice, 1);
    sent(0).fail(isBusy);
    await settled();
    failures()[0]?.retry?.();
    expect(m.sent).toHaveLength(2);
    expect(hook().refocus.current).toBeNull();
  });
  it('fitted amounts and a new meal count as unsaved, and as unsure when nobody knows', async () => {
    hook().fit();
    sent(0).fail(isBusy);
    await settled();
    expect(hook()).toMatchObject({ unsaved: 1, unsure: 0 });
    hook().newMeal();
    renewed().fail(lost);
    await settled();
    expect(hook()).toMatchObject({ unsaved: 0, unsure: 1 });
    planId = 'p2';
    expect(hook()).toMatchObject({ unsaved: 0, unsure: 0 });
  });

  const moved = 'This plan was changed somewhere else, so it was loaded again.';
  const fails = async (press: () => void) => {
    press();
    unmount();
    (m.sent.at(-1) ?? renewed()).fail(isBusy);
    await settled();
    expect(failures()).toHaveLength(1);
    return failures()[0]?.retry;
  };
  const expectNothingSent = (sentBefore: number) => {
    expect(m.sent.length + m.renewed.length).toBe(sentBefore);
    expect(failures()).toEqual([]);
    expect(hook().notice).toBe(moved);
  };
  const swap = () => {
    hook().startSwap(rice);
    hook().choose(chicken);
  };
  it.each([
    [
      'a new meal',
      'holds the next option',
      () => hook().newMeal(),
      itemsOf([{ ...rice, id: 'c1' }]),
    ],
    ['a new meal', 'is gone', () => hook().newMeal(), []],
    ['a fit', 'holds the next option', () => hook().fit(), itemsOf([{ ...rice, id: 'c1' }])],
    ['a fit', 'is gone', () => hook().fit(), []],
  ])('%s is not sent again once its number %s', async (_what, _why, press, now) => {
    const retry = await fails(press);
    read(now);
    retry?.();
    expectNothingSent(1);
  });
  it.each([
    ['an amount', () => hook().step(rice, 1)],
    ['a swap', swap],
    ['a removal', () => hook().remove(rice)],
  ])('%s is not sent again for a food that was swapped somewhere else', async (_what, press) => {
    const retry = await fails(press);
    read(itemsOf([rice, dal], { foodId: 'f-oil' }));
    retry?.();
    expectNothingSent(1);
    expect(hook().amountOf(rice)).toBe(100);
  });
  it.each([
    ['a swap', swap],
    ['a removal', () => hook().remove(rice)],
  ])('%s is sent again while the food is still the same', async (_what, press) => {
    const retry = await fails(press);
    retry?.();
    expect(m.sent.map((s) => s.ops)).toEqual([sent(0).ops, sent(0).ops]);
  });
  it('a food is added again after the coach looked at the sheet of another option', async () => {
    const retry = await fails(() => {
      hook().startAdd();
      hook().choose(chicken);
    });
    optionKey = '0.1';
    sheet = {
      ...sheetOf([{ ...rice, id: 'b1' }]),
      edit: {
        mealIndex: 0,
        mealSlot: 'breakfast',
        option: 1,
        letter: 'A',
        only: true,
        blocked: {},
      },
    };
    hook();
    retry?.();
    expect(m.sent).toHaveLength(2);
    expect(sent(1).ops).toEqual(sent(0).ops);
    expect(hook().notice).toBe('');
  });

  const optionOf = (day: number) => itemsOf([{ ...rice, id: `o${day}` }], { day });
  const buildByHand = async () => {
    sheet = sheetOf([]);
    items = optionOf(1);
    return await fails(() => hook().choose(chicken));
  };
  it('the first food of an option built by hand is not sent into a meal that took its place', async () => {
    const retry = await buildByHand();
    read([...optionOf(1), ...optionOf(2)]);
    retry?.();
    expectNothingSent(1);
  });
  it('and is sent again while the place is still free', async () => {
    const retry = await buildByHand();
    read(optionOf(1));
    retry?.();
    expect(m.sent.map((s) => s.ops)).toEqual([sent(0).ops, sent(0).ops]);
    expect(sent(1).ops).toMatchObject([{ op: 'add', day: 2, shown: [] }]);
  });
  it.each([
    ['a food', () => hook().choose(chicken)],
    ['a fit', () => hook().fit()],
    ['a new meal', () => hook().newMeal()],
  ])(
    '%s that failed goes with its option, and not while the plan is loading',
    async (_what, press) => {
      const edit = sheetOf().edit;
      if (edit === null) throw new Error('no edit');
      optionKey = '1.3';
      sheet = { ...sheetOf([]), edit: { ...edit, option: 3, letter: 'C' } };
      items = [...optionOf(1), ...optionOf(2)];
      press();
      (m.sent.at(-1) ?? renewed()).fail(isBusy);
      await settled();
      read([]);
      read([...optionOf(1), ...optionOf(2)]);
      expect(hook().unsaved).toBe(1);
      read(optionOf(1));
      expect(hook().unsaved).toBe(0);
      read([...optionOf(1), ...optionOf(2)]);
      expect(hook().unsaved).toBe(0);
    },
  );
});
