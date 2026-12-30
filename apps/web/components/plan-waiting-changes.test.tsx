// @vitest-environment jsdom
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { act, Activity, StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
});
vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));
vi.mock('../../../packages/app/src/features/auth/use-sign-out-sync', () => ({
  useSignOutSync: () => undefined,
}));

const { configureApiClient, SESSION_HINT_COOKIE } = await import('@gymos/contracts');
const { AppProviders } = await import('../../../packages/app/src/provider');
const { usePlan } = await import('../../../packages/app/src/api');
const { qk } = await import('../../../packages/app/src/api/query-keys');
const { usePlanDeckChanges } =
  await import('../../../packages/app/src/features/plan-deck/use-plan-deck-changes');
const { setSessionPresence } =
  await import('../../../packages/app/src/features/shell/session-presence');

const G = { name: 'g', grams: 1, step: 10, max: null, maxGrams: null };
type Row = { id: string; day: number; foodId: string; portionGrams: number; position: number };
const row = (id: string, over: Partial<Row> = {}): Row => ({
  id,
  day: 1,
  foodId: `food-${id}`,
  portionGrams: 100,
  position: 0,
  ...over,
});
const asItem = (r: Row) => ({
  ...r,
  mealIndex: 0,
  mealSlot: 'breakfast',
  unit: G,
  amount: r.portionGrams,
  macros: { kcal: 260, proteinG: 1, fatG: 1, carbsG: 1 },
});
const drift = { options: [], allergens: { conflicts: [] }, ruleConflicts: [] };
const pageOf = (rows: Row[]) => ({ plan: { id: 'p1' }, items: rows.map(asItem), meals: [], drift });
const food = (id: string) => ({ id, name: id, unit: G });
const at = (option: number) => ({ mealIndex: 0, mealSlot: 'breakfast' as const, option });

type Op = Record<string, unknown>;
type Sent = { ops: Op[]; key: string | undefined; answer: (how: () => Response) => Promise<void> };
let root: Root;
let host: HTMLElement;
let rows: Row[] = [];
let isReadLost = false;
let clockBack = 0;
let client: QueryClient | null = null;
let checks: Sent[] = [];
let saves: Sent[] = [];
let model: ReturnType<typeof usePlanDeckChanges>;
const moved = vi.fn();
const savedAfterAll = vi.fn();
const toldSaved = vi.fn();
let settled: Promise<unknown> = Promise.resolve();

const pass = (ms = 100) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
const problem =
  (status: number, code: string, detail = '') =>
  () =>
    Response.json({ status, code, title: code, detail }, { status });
const lost = (): Response => {
  throw new TypeError('Failed to fetch');
};
const elsewhere = problem(409, 'PLAN_CHANGED');
const alreadySaved = problem(409, 'ALREADY_SAVED');
const refused = (foodId: string) =>
  problem(422, 'ALLERGEN_CONFLICT', `allergen=peanut, foodId=${foodId}`);
const holding = (...with_: Row[]) => {
  const page = pageOf(with_);
  return () => Response.json(page);
};
const landed = (...with_: Row[]) => {
  rows = with_;
  return holding(...with_);
};

const server = (input: string, init?: RequestInit): Promise<Response> => {
  const path = new URL(input, 'http://localhost').pathname;
  if (path === '/v1/me') return Promise.resolve(Response.json({ userId: 'coach-1' }));
  if ((init?.method ?? 'GET') === 'GET') {
    if (path !== '/v1/meal-plans/p1') return Promise.resolve(Response.json({ items: [] }));
    return isReadLost
      ? Promise.reject(new TypeError('Failed to fetch'))
      : Promise.resolve(holding(...rows)());
  }
  return new Promise<() => Response>((resolve) => {
    const { ops } = JSON.parse(typeof init?.body === 'string' ? init.body : '') as { ops: Op[] };
    const key = new Headers(init?.headers).get('idempotency-key') ?? undefined;
    const answer = async (how: () => Response) => {
      resolve(how);
      await pass();
    };
    (path.endsWith('/check') ? checks : saves).push({ ops, key, answer });
  }).then((how) => how());
};

const PlanProbe = () => {
  client = useQueryClient();
  const plan = usePlan('p1');
  model = usePlanDeckChanges({
    clientId: 'c1',
    saved: plan.data === undefined ? null : { ...plan.data, drift: pageOf([]).drift as never },
    readAt: plan.dataUpdatedAt - clockBack,
    reload: async () => {
      const read = await plan.refetch();
      return read.isSuccess ? read.data : null;
    },
    settle: () => settled,
    landed: toldSaved,
    moved,
    savedAfterAll,
  });
  return null;
};
const draw = async (isOpen: boolean, mode: 'visible' | 'hidden' = 'visible') => {
  act(() =>
    root.render(
      <StrictMode>
        <AppProviders openPlace={() => undefined}>
          {isOpen ? (
            <Activity mode={mode}>
              <PlanProbe />
            </Activity>
          ) : null}
        </AppProviders>
      </StrictMode>,
    ),
  );
  await pass();
};
const doing = async (...steps: (() => unknown)[]) => {
  for (const step of steps) {
    act(() => void step());
    await pass();
  }
};
const last = (all: Sent[]): Sent => {
  const one = all.at(-1);
  if (one === undefined) throw new Error('nothing was sent');
  return one;
};
const amountOf = (id: string, grams: number) => ({
  op: 'set-portion',
  itemId: id,
  portionGrams: grams,
});
const press = () => doing(() => model.save());

beforeEach(async () => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers({ now: Date.parse('2026-12-23T19:00:00+05:00') });
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.stubGlobal('fetch', vi.fn(server));
  configureApiClient({ baseUrl: 'http://localhost', getAccessToken: () => null });
  const inADay = Math.floor(Date.now() / 1000) + 90_000;
  document.cookie = `${SESSION_HINT_COOKIE}=${inADay}.${inADay}; path=/`;
  act(() => setSessionPresence(true));
  rows = [row('a'), row('b', { position: 1 })];
  isReadLost = false;
  clockBack = 0;
  checks = [];
  saves = [];
  moved.mockClear();
  savedAfterAll.mockClear();
  toldSaved.mockClear();
  settled = Promise.resolve();
  host = document.createElement('div');
  root = createRoot(host);
  await draw(true);
});
afterEach(async () => {
  act(() => setSessionPresence(false));
  await pass(1000);
  act(() => root.unmount());
  document.cookie = `${SESSION_HINT_COOKIE}=; path=/; max-age=0`;
  vi.useRealTimers();
});

const A110 = row('a', { portionGrams: 110 });
const B = row('b', { position: 1 });
const loseSave = async () => {
  await doing(() => model.setAmount('a', 110, G));
  await last(checks).answer(holding(A110, B));
  await press();
  await last(saves).answer(lost);
  expect(model.failure).toEqual({ kind: 'unreached' });
};

describe('a refused food and the options around it', () => {
  it('an option it empties leaves no gap', async () => {
    await doing(
      () => model.add(at(2), food('nut'), 100),
      () => model.add(at(3), food('rice'), 100),
    );
    await last(checks).answer(refused('nut'));
    expect(last(checks).ops).toMatchObject([{ op: 'add', day: 2, foodId: 'rice' }]);
    expect(model).toMatchObject({ count: 1, notTaken: { foodId: 'nut' }, failure: null });
  });
  it('the removed option comes back when the meal would have none', async () => {
    await doing(
      () => model.add(at(2), food('nut'), 100),
      () => model.removeOption(at(1)),
    );
    await last(checks).answer(refused('nut'));
    expect(model).toMatchObject({ count: 0, notTaken: { foodId: 'nut' } });
    expect(moved).not.toHaveBeenCalled();
  });
});

describe('an answer nobody expected', () => {
  const codes = ['OPTION_GAP', 'OPTION_LIMIT', 'LAST_OPTION', 'OPTION_NOT_FOUND', 'ITEM_NOT_FOUND'];
  it.each([...codes, 'VALIDATION_FAILED'])('%s keeps every change', async (code) => {
    await doing(() => model.setAmount('a', 110, G));
    await last(checks).answer(problem(422, code));
    expect(model).toMatchObject({ count: 1, failure: { kind: 'declined' } });
    await press();
    await last(saves).answer(problem(422, code));
    expect(model).toMatchObject({ count: 1, failure: { kind: 'declined' }, isSaving: false });
    expect(moved).not.toHaveBeenCalled();
  });
  it.each([
    [422, 'PLAN_NOT_EDITABLE'],
    [404, 'NOT_FOUND'],
  ])('%s %s: no draft is left to change', async (status, code) => {
    await doing(() => model.setAmount('a', 110, G));
    await press();
    await last(saves).answer(problem(status, code));
    expect(model.count).toBe(0);
    expect(moved).toHaveBeenCalledOnce();
  });
  it('a refused save gets a new key, a lost one keeps its own', async () => {
    await loseSave();
    await press();
    expect(last(saves).key).toBe(saves[0]?.key);
    await last(saves).answer(refused('food-a'));
    await press();
    expect(last(saves).key).not.toBe(saves[0]?.key);
  });
});

describe('a check answered after the list changed', () => {
  it('a food swapped away meanwhile is not reported, and the newest list is checked', async () => {
    await doing(
      () => model.swap('a', food('nut')),
      () => model.swap('a', food('egg')),
    );
    await last(checks).answer(refused('nut'));
    expect(checks).toHaveLength(2);
    expect(last(checks).ops).toMatchObject([{ op: 'swap', foodId: 'egg' }]);
    await last(checks).answer(holding(row('a', { foodId: 'egg' }), B));
    expect(model).toMatchObject({ count: 1, check: 'idle', failure: null, notTaken: null });
  });
  it.each([
    ['declined', problem(422, 'VALIDATION_FAILED')],
    ['lost', lost],
  ])('%s: the newest list is asked for itself', async (_name, how) => {
    await doing(
      () => model.setAmount('a', 110, G),
      () => model.setAmount('b', 120, G),
    );
    await last(checks).answer(how);
    expect(last(checks).ops).toEqual([amountOf('a', 110), amountOf('b', 120)]);
    expect(model).toMatchObject({ count: 2, check: 'out', failure: null });
  });
});

describe('the own save, whose answer was lost', () => {
  const change = () => doing(() => model.setAmount('b', 120, G));
  it('kept no answer, but the plan holds what was sent: the newer change stays', async () => {
    await loseSave();
    await change();
    landed(A110, B);
    await last(checks).answer(elsewhere);
    await last(saves).answer(alreadySaved);
    expect(model).toMatchObject({ count: 1, failure: null });
    expect(last(checks).ops).toEqual([amountOf('b', 120)]);
  });
  it('kept no answer, and the plan holds something else: changed somewhere else', async () => {
    await loseSave();
    await change();
    landed(row('a', { portionGrams: 130 }), B);
    await last(checks).answer(elsewhere);
    await last(saves).answer(alreadySaved);
    expect(model).toMatchObject({ count: 2, failure: { kind: 'moved' } });
  });
  it('kept no answer, and was never checked: changed somewhere else', async () => {
    await doing(() => model.setAmount('a', 110, G));
    await last(checks).answer(lost);
    await press();
    await last(saves).answer(lost);
    await change();
    landed(A110, B);
    await last(checks).answer(elsewhere);
    await last(saves).answer(alreadySaved);
    expect(model).toMatchObject({ count: 2, failure: { kind: 'moved' } });
  });
  it('kept no answer, and the plan cannot be read: "Try again" asks once more', async () => {
    await loseSave();
    await change();
    isReadLost = true;
    await last(checks).answer(elsewhere);
    await last(saves).answer(alreadySaved);
    await pass(60_000);
    expect(model).toMatchObject({ count: 2, check: 'failed' });
    expect(model.failure).toBeNull();
    isReadLost = false;
    landed(A110, B);
    await doing(() => model.checkAgain());
    await last(checks).answer(elsewhere);
    await last(saves).answer(alreadySaved);
    expect(model.count).toBe(1);
  });
  it('is found by a check that left before the save', async () => {
    await doing(() => model.setAmount('a', 110, G));
    await press();
    await last(saves).answer(lost);
    await change();
    await last(checks).answer(elsewhere);
    expect(saves).toHaveLength(2);
    expect(last(saves)).toMatchObject({ key: saves[0]?.key, ops: saves[0]?.ops });
    await last(saves).answer(landed(A110, B));
    expect(model).toMatchObject({ count: 1, failure: null });
  });
  it('a check refused while the save still runs waits for it', async () => {
    await doing(() => model.setAmount('a', 110, G));
    await press();
    await last(checks).answer(elsewhere);
    expect(saves).toHaveLength(1);
    expect(model).toMatchObject({ count: 1, failure: null, isSaving: true });
    await last(saves).answer(landed(A110, B));
    expect(model).toMatchObject({ count: 0, failure: null, isSaving: false });
    expect(saves).toHaveLength(1);
    expect(moved).not.toHaveBeenCalled();
  });
  it('found by "Save": when the second save is lost, the newer change is checked again', async () => {
    await loseSave();
    await change();
    await last(checks).answer(lost);
    await press();
    await last(saves).answer(elsewhere);
    await last(saves).answer(landed(A110, B));
    const before = checks.length;
    await last(saves).answer(lost);
    expect(checks).toHaveLength(before + 1);
    await last(checks).answer(holding(A110, row('b', { position: 1, portionGrams: 120 })));
    expect(model).toMatchObject({ count: 1, check: 'idle', failure: { kind: 'unreached' } });
  });
  it('saved after all, but the plan cannot be read: the changes stay and can be tried again', async () => {
    await loseSave();
    isReadLost = true;
    await press();
    await last(saves).answer(alreadySaved);
    await pass(60_000);
    expect(model).toMatchObject({ count: 1, failure: { kind: 'unreached' }, isSaving: false });
    isReadLost = false;
    landed(A110, B);
    await press();
    expect(last(saves).key).toBe(saves[0]?.key);
    await last(saves).answer(alreadySaved);
    expect(model).toMatchObject({ count: 0, failure: null });
  });
});

describe('changes given up after a save whose answer was lost', () => {
  const ways: [string, () => unknown][] = [
    ['discarded', () => model.discard()],
    ['put back by hand', () => model.setAmount('a', 100, G)],
  ];
  it.each(ways)('%s: the plan is read again, and a save that arrived is said', async (_n, way) => {
    await loseSave();
    landed(A110, B);
    await doing(way);
    expect(model.count).toBe(0);
    expect(savedAfterAll).toHaveBeenCalledExactlyOnceWith(1);
    expect(moved).not.toHaveBeenCalled();
  });
  it.each(ways)('%s: a save that never arrived says nothing', async (_n, way) => {
    await loseSave();
    await doing(way);
    expect(savedAfterAll).not.toHaveBeenCalled();
    expect(moved).not.toHaveBeenCalled();
  });
  const loseUnchecked = async () => {
    await doing(() => model.swap('a', { id: 'f-new', name: 'new', unit: G }));
    await press();
    await last(saves).answer(lost);
    await pass(60_000);
  };
  it('a save sent before its check had answered is known too', async () => {
    await loseUnchecked();
    landed(row('a', { foodId: 'f-new', portionGrams: 70 }), B);
    await doing(() => model.discard());
    expect(savedAfterAll).toHaveBeenCalledExactlyOnceWith(1);
    expect(moved).not.toHaveBeenCalled();
  });
  it('another swap of that food is not taken for it', async () => {
    await loseUnchecked();
    landed(row('a', { foodId: 'f-other', portionGrams: 70 }), B);
    await doing(() => model.discard());
    expect(moved).toHaveBeenCalledOnce();
    expect(savedAfterAll).not.toHaveBeenCalled();
  });
  it("somebody else's change is said as such", async () => {
    await loseSave();
    landed(row('a', { portionGrams: 130 }), B);
    await doing(() => model.discard());
    expect(moved).toHaveBeenCalledOnce();
    expect(savedAfterAll).not.toHaveBeenCalled();
  });
});

describe('leaving and coming back while a save runs', () => {
  const leaveSaving = async () => {
    await doing(() => model.setAmount('a', 110, G));
    await last(checks).answer(holding(A110, B));
    await press();
    await draw(false);
  };
  it('shows the save, takes nothing meanwhile, and nothing waits once it worked', async () => {
    await leaveSaving();
    await draw(true);
    expect(model).toMatchObject({ count: 1, isSaving: true });
    expect(model.setAmount('b', 120, G)).toBe(false);
    await last(saves).answer(landed(A110, B));
    expect(model).toMatchObject({ count: 0, isSaving: false, failure: null });
  });
  it('shows the failure when it did not', async () => {
    await leaveSaving();
    await draw(true);
    await last(saves).answer(lost);
    expect(model).toMatchObject({ count: 1, isSaving: false, failure: { kind: 'unreached' } });
  });
  it('nothing is kept when the session ended meanwhile, also after a new sign-in', async () => {
    await leaveSaving();
    act(() => setSessionPresence(false));
    act(() => setSessionPresence(true));
    await last(saves).answer(lost);
    await draw(true);
    expect(model).toMatchObject({ count: 0, failure: null, isSaving: false });
  });
  it('a page that is gone does not act on its check; the new page asks itself', async () => {
    await loseSave();
    await doing(() => model.setAmount('b', 120, G));
    const old = last(checks);
    await draw(false);
    await draw(true);
    expect(checks.at(-1)).not.toBe(old);
    await old.answer(elsewhere);
    expect(saves).toHaveLength(1);
    expect(model.count).toBe(2);
  });
});

describe('answers that come late or together', () => {
  const change = () => doing(() => model.setAmount('a', 110, G));
  it('a check answered while the save runs is drawn, and the save still ends it', async () => {
    await change();
    await press();
    await last(checks).answer(holding(A110, B));
    expect(model).toMatchObject({ count: 1, check: 'idle', isSaving: true });
    await last(saves).answer(landed(A110, B));
    expect(model).toMatchObject({ count: 0, isSaving: false });
  });
  it.each([
    ['taken', () => holding(A110, B)()],
    ['refused', refused('food-a')],
    ['changed', elsewhere],
    ['no draft', problem(422, 'PLAN_NOT_EDITABLE')],
  ])('a check (%s) answered after the save worked changes nothing', async (_name, how) => {
    await change();
    await press();
    await last(saves).answer(landed(A110, B));
    await last(checks).answer(how);
    expect(model).toMatchObject({ count: 0, failure: null, notTaken: null });
    expect([checks.length, saves.length]).toEqual([1, 1]);
    expect(moved).not.toHaveBeenCalled();
  });
  it('a check answered after a discard changes nothing', async () => {
    await change();
    await doing(() => model.discard());
    await last(checks).answer(refused('food-a'));
    expect(model).toMatchObject({ count: 0, failure: null, notTaken: null });
    expect(checks).toHaveLength(1);
  });
  it('nothing is discarded, and no second save starts, while a save runs', async () => {
    await change();
    await press();
    await doing(
      () => model.discard(),
      () => model.save(),
    );
    expect(model).toMatchObject({ count: 1, isSaving: true });
    expect(saves).toHaveLength(1);
  });
  it('a save refused as changed elsewhere ends the check that is out', async () => {
    await change();
    await press();
    await last(saves).answer(elsewhere);
    await last(checks).answer(elsewhere);
    expect(model).toMatchObject({ count: 1, check: 'failed', failure: { kind: 'moved' } });
    expect([checks.length, saves.length]).toEqual([1, 1]);
    await press();
    expect(saves).toHaveLength(1);
  });
  it('"Save" pressed while the check looks for the own save sends the newer change once', async () => {
    await loseSave();
    await doing(() => model.setAmount('b', 120, G));
    await last(checks).answer(elsewhere);
    await press();
    expect(saves).toHaveLength(2);
    await last(saves).answer(landed(A110, B));
    await last(saves).answer(elsewhere);
    await last(saves).answer(landed(A110, B));
    expect(last(saves).ops).toEqual([amountOf('b', 120)]);
    await last(saves).answer(landed(A110, row('b', { position: 1, portionGrams: 120 })));
    expect(model).toMatchObject({ count: 0, failure: null, isSaving: false });
  });
  it('a hidden page asks again when it is shown', async () => {
    await change();
    await draw(true, 'hidden');
    await last(checks).answer(holding(A110, B));
    expect(checks).toHaveLength(1);
    await draw(true);
    expect(checks).toHaveLength(2);
    await last(checks).answer(holding(A110, B));
    expect(model).toMatchObject({ count: 1, check: 'idle' });
  });
});

const B120 = row('b', { position: 1, portionGrams: 120 });

describe('the plan read again after a discard', () => {
  const discardUnread = async () => {
    await loseSave();
    landed(A110, B);
    isReadLost = true;
    await doing(() => model.discard());
    await pass(60_000);
  };
  it('a read that fails is said, and "Try again" reads once more', async () => {
    await discardUnread();
    expect(model).toMatchObject({
      count: 0,
      page: null,
      failure: { kind: 'unreached' },
      isReading: false,
      isUnread: true,
      mayBeSaved: true,
    });
    isReadLost = false;
    await press();
    expect(savedAfterAll).toHaveBeenCalledOnce();
    expect(model).toMatchObject({ count: 0, failure: null });
    expect(saves).toHaveLength(1);
  });
  it('says that it is running, and takes no change meanwhile', async () => {
    await loseSave();
    isReadLost = true;
    await doing(() => model.discard());
    expect(model).toMatchObject({ count: 0, isReading: true, isSaving: false, failure: null });
    expect(model.setAmount('b', 120, G)).toBe(false);
    await pass(60_000);
    expect(model.isReading).toBe(false);
  });
  it('a change made after a failed read finds the own save and undoes what was discarded', async () => {
    await discardUnread();
    await doing(() => model.setAmount('b', 120, G));
    await last(checks).answer(elsewhere);
    await last(saves).answer(holding(A110, B));
    expect(last(checks).ops).toEqual([amountOf('a', 100), amountOf('b', 120)]);
    expect(model).toMatchObject({ count: 2, undoing: 1, failure: null });
  });
  it('a change on top of an own save undoes nothing that was discarded', async () => {
    await loseSave();
    await doing(() => model.setAmount('b', 120, G));
    await last(checks).answer(elsewhere);
    await last(saves).answer(holding(A110, B));
    expect(model).toMatchObject({ count: 1, undoing: 0 });
  });
  it('tells the page when the plan is as it was', async () => {
    await loseSave();
    const asItWas = vi.fn();
    await doing(() => model.discard(asItWas));
    expect(asItWas).toHaveBeenCalledOnce();
    landed(A110, B);
    await loseSave();
    await doing(() => model.discard(asItWas));
    expect(asItWas).toHaveBeenCalledOnce();
  });
  it('a page opened later reads the plan by itself', async () => {
    await discardUnread();
    await draw(false);
    isReadLost = false;
    await draw(true);
    expect(savedAfterAll).toHaveBeenCalledOnce();
    expect(model).toMatchObject({ count: 0, failure: null, isReading: false });
  });
  it('after "changed somewhere else" the plan is read, and its change is not called the own save', async () => {
    await loseSave();
    await doing(() => model.setAmount('b', 120, G));
    await last(checks).answer(elsewhere);
    await last(saves).answer(elsewhere);
    expect(model.failure).toEqual({ kind: 'moved' });
    landed(A110, B);
    await doing(() => model.discard());
    expect(moved).toHaveBeenCalledOnce();
    expect(savedAfterAll).not.toHaveBeenCalled();
    expect(model).toMatchObject({ count: 0, failure: null });
  });
});

describe('a newer plan that arrives by itself after a failed read', () => {
  const comeBack = async () => {
    isReadLost = false;
    await doing(() => window.dispatchEvent(new Event('visibilitychange')));
  };
  const unread = async () => {
    await loseSave();
    isReadLost = true;
    await doing(() => model.discard());
    await pass(60_000);
    expect(model.failure).toEqual({ kind: 'unreached' });
  };
  it('tells the save that arrived, and the next change undoes nothing', async () => {
    await unread();
    landed(A110, B);
    await comeBack();
    expect(savedAfterAll).toHaveBeenCalledOnce();
    expect(model).toMatchObject({ count: 0, failure: null });
    await doing(() => model.setAmount('b', 120, G));
    expect(last(checks).ops).toEqual([amountOf('b', 120)]);
    await press();
    expect(last(saves).ops).toEqual([amountOf('b', 120)]);
    expect(savedAfterAll).toHaveBeenCalledOnce();
  });
  const bAloneIsSent = async () => {
    expect(savedAfterAll).toHaveBeenCalledOnce();
    expect(model).toMatchObject({ count: 0, failure: null });
    await doing(() => model.setAmount('b', 120, G));
    await press();
    expect(last(saves).ops).toEqual([amountOf('b', 120)]);
    await last(saves).answer(holding(A110, row('b', { position: 1, portionGrams: 120 })));
    expect(model).toMatchObject({ count: 0, failure: null });
    expect(savedAfterAll).toHaveBeenCalledOnce();
    expect(moved).not.toHaveBeenCalled();
  };
  it('counts when it was on the page before the discard', async () => {
    await loseSave();
    act(() => void client?.setQueryData(qk.plan('p1'), pageOf([A110, B])));
    await pass();
    expect(savedAfterAll).not.toHaveBeenCalled();
    isReadLost = true;
    await doing(() => model.discard());
    await pass(60_000);
    await bAloneIsSent();
  });
  it('counts when it arrived while the page was closed', async () => {
    await unread();
    await draw(false);
    act(() => void client?.setQueryData(qk.plan('p1'), pageOf([A110, B])));
    await draw(true);
    await pass(60_000);
    await bAloneIsSent();
  });
  it.each([
    ['older', 3_600_000],
    ['equal', 0],
  ])('counts when its time of reading is %s', async (_name, back) => {
    await unread();
    const before = client?.getQueryState(qk.plan('p1'))?.dataUpdatedAt ?? 0;
    clockBack = back;
    act(() => void client?.setQueryData(qk.plan('p1'), pageOf([A110, B]), { updatedAt: before }));
    await pass();
    await bAloneIsSent();
  });
  it('takes the old amount as a change of the plan on screen', async () => {
    await unread();
    landed(A110, B);
    await comeBack();
    await doing(() => model.setAmount('a', 100, G));
    expect(model.count).toBe(1);
    expect(last(checks).ops).toEqual([amountOf('a', 100)]);
    expect(savedAfterAll).toHaveBeenCalledOnce();
  });
  it('is said once when somebody else changed it', async () => {
    await unread();
    landed(row('a', { portionGrams: 130 }), B);
    await comeBack();
    expect(moved).toHaveBeenCalledOnce();
    expect(savedAfterAll).not.toHaveBeenCalled();
    expect(model.failure).toBeNull();
  });
  it('ends the failure without a word when nothing had changed', async () => {
    await unread();
    await comeBack();
    expect(model).toMatchObject({ count: 0, failure: null });
    expect(moved).not.toHaveBeenCalled();
    expect(savedAfterAll).not.toHaveBeenCalled();
  });
  it.each(['before its check answers', 'after its check answered', 'while its save is out'])(
    'keeps a change that waits already on the plan it was made on: %s',
    async (when) => {
      await unread();
      await doing(() => model.setAmount('b', 120, G));
      if (when === 'after its check answered') await last(checks).answer(lost);
      if (when === 'while its save is out') await press();
      landed(A110, B);
      await comeBack();
      expect(savedAfterAll).not.toHaveBeenCalled();
      expect(moved).not.toHaveBeenCalled();
      expect(model.count).toBe(1);
      if (when === 'while its save is out') await last(saves).answer(elsewhere);
      else {
        if (when === 'after its check answered') await doing(() => model.checkAgain());
        await last(checks).answer(elsewhere);
      }
      await last(saves).answer(holding(A110, B));
      expect(model).toMatchObject({ count: 2, failure: null });
      expect([...checks, ...saves].map((s) => s.ops)).toContainEqual([
        amountOf('a', 100),
        amountOf('b', 120),
      ]);
    },
  );
});

describe('changes discarded while the page looks for their save', () => {
  const discardSearching = async () => {
    await loseSave();
    await doing(() => model.setAmount('b', 120, G));
    await last(checks).answer(elsewhere);
    expect(saves).toHaveLength(2);
    await doing(() => model.discard());
    expect(model).toMatchObject({ count: 0, isReading: true });
  };
  it.each([
    ['found', () => holding(A110, B)],
    ['not answered', () => lost],
    ['refused', () => elsewhere],
  ] as const)('a save that arrived is said once: %s', async (_name, how) => {
    await discardSearching();
    landed(A110, B);
    await last(saves).answer(how());
    await pass(60_000);
    expect(savedAfterAll).toHaveBeenCalledOnce();
    expect(moved).not.toHaveBeenCalled();
    expect(model).toMatchObject({ count: 0, isReading: false, failure: null });
  });
  it('a save that never arrived says nothing', async () => {
    await discardSearching();
    await last(saves).answer(elsewhere);
    expect(savedAfterAll).not.toHaveBeenCalled();
    expect(model).toMatchObject({ count: 0, isReading: false });
  });
});

describe('a save that finds the plan changed somewhere else', () => {
  it('forgets the earlier tries, so a later read does not call it the own save', async () => {
    await loseSave();
    await doing(() => model.setAmount('b', 120, G));
    await press();
    await last(saves).answer(elsewhere);
    await last(saves).answer(elsewhere);
    expect(model.failure).toEqual({ kind: 'moved' });
    landed(A110, B);
    await doing(() => model.discard());
    expect(moved).toHaveBeenCalledOnce();
    expect(savedAfterAll).not.toHaveBeenCalled();
  });
});

describe('a save that worked', () => {
  it('stays on screen until the page has read the numbers again', async () => {
    let settle = (): void => undefined;
    settled = new Promise<void>((resolve) => (settle = resolve));
    await doing(() => model.setAmount('a', 110, G));
    await last(checks).answer(holding(A110, B));
    await press();
    await last(saves).answer(landed(A110, B));
    expect(model).toMatchObject({ count: 1, isSaving: true });
    expect(toldSaved).not.toHaveBeenCalled();
    expect(model.setAmount('b', 120, G)).toBe(false);
    settle();
    await pass();
    expect(model).toMatchObject({ count: 0, isSaving: false });
    expect(toldSaved).toHaveBeenCalledOnce();
  });
  it('is not told to a page that was left', async () => {
    await doing(() => model.setAmount('a', 110, G));
    await press();
    await draw(true, 'hidden');
    await last(saves).answer(landed(A110, B));
    expect(toldSaved).not.toHaveBeenCalled();
  });
});

describe('the most changes at once', () => {
  it('a removed option is not taken when it would be change 51', async () => {
    for (let i = 0; i < 50; i += 1) act(() => void model.add(at(2), food(`f${i}`), 100));
    await pass();
    expect(model.count).toBe(50);
    expect(model.canRemoveOption({ mealIndex: 0, option: 2 })).toBe(true);
    expect(model.canRemoveOption({ mealIndex: 0, option: 1 })).toBe(false);
  });
});

describe('changes dropped by the page', () => {
  it('leave the screen and the memory without a read', async () => {
    await loseSave();
    await doing(() => model.forget());
    await draw(false);
    await draw(true);
    expect(model).toMatchObject({ count: 0, isReading: false, failure: null });
  });
});

describe('a quick save, checked only after it was sent', () => {
  const quickSave = async () => {
    await doing(() => model.setAmount('a', 110, G));
    await press();
    await last(saves).answer(lost);
  };
  it('is known after a discard', async () => {
    await quickSave();
    await last(checks).answer(holding(A110, B));
    landed(A110, B);
    await doing(() => model.discard());
    expect(savedAfterAll).toHaveBeenCalledOnce();
    expect(moved).not.toHaveBeenCalled();
  });
  it('is known when the list has changed before the check answers', async () => {
    await quickSave();
    await doing(() => model.setAmount('b', 120, G));
    await last(checks).answer(holding(A110, B));
    landed(A110, B);
    await last(checks).answer(elsewhere);
    await last(saves).answer(alreadySaved);
    expect(model).toMatchObject({ count: 1, failure: null });
    expect(last(checks).ops).toEqual([amountOf('b', 120)]);
  });
});

describe('a late answer', () => {
  const searching = async () => {
    await loseSave();
    await doing(() => model.setAmount('b', 120, G));
  };
  const newSession = () => {
    act(() => setSessionPresence(false));
    act(() => setSessionPresence(true));
  };
  it('after leaving does not bring discarded changes back', async () => {
    await searching();
    await last(checks).answer(elsewhere);
    const old = last(saves);
    await draw(false);
    await draw(true);
    await doing(() => model.discard());
    await old.answer(holding(A110, B));
    await draw(false);
    await draw(true);
    expect(model.count).toBe(0);
  });
  it('to a save, after sign-out, sends nothing', async () => {
    await searching();
    await press();
    await last(saves).answer(elsewhere);
    expect(saves).toHaveLength(3);
    newSession();
    await last(saves).answer(landed(A110, B));
    expect(saves).toHaveLength(3);
  });
  it('to the save itself, after sign-out, sends nothing', async () => {
    await searching();
    await press();
    newSession();
    await last(saves).answer(elsewhere);
    expect(saves).toHaveLength(2);
  });
  it('to a check, after sign-out, sends nothing', async () => {
    await searching();
    newSession();
    const before = checks.length;
    await last(checks).answer(elsewhere);
    expect([checks.length, saves.length]).toEqual([before, 1]);
  });
});

describe('a check answered while a failed save is shown', () => {
  const failed = async () => {
    await doing(() => model.setAmount('a', 110, G));
    await press();
    await last(saves).answer(lost);
  };
  it('declined: the failed save stays in view and keeps its key', async () => {
    await failed();
    await last(checks).answer(problem(422, 'VALIDATION_FAILED'));
    expect(model).toMatchObject({ count: 1, check: 'failed', failure: { kind: 'unreached' } });
    await press();
    expect(last(saves).key).toBe(saves[0]?.key);
  });
  it('no draft: the list goes and the page is told', async () => {
    await failed();
    await last(checks).answer(problem(422, 'PLAN_NOT_EDITABLE'));
    expect(model).toMatchObject({ count: 0, failure: null });
    expect(moved).toHaveBeenCalledOnce();
  });
  it('a refused food goes, and the others stay', async () => {
    await doing(
      () => model.setAmount('b', 120, G),
      () => model.swap('a', food('nut')),
    );
    await press();
    await last(saves).answer(lost);
    await last(checks).answer(holding(row('a'), B120));
    await last(checks).answer(refused('nut'));
    expect(last(checks).ops).toEqual([amountOf('b', 120)]);
    expect(model).toMatchObject({ count: 1, notTaken: { foodId: 'nut' } });
  });
});
