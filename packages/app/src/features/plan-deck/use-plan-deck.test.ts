import { onlineManager } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { ApiError } from '@gymos/contracts';
import type { ClientDetail, PlanDrift, PlanWithItems } from '@gymos/contracts';
import { commit, render, resetRuntime, unmount } from '../../glass-deck/fake-react-test-runtime';
import { READ_FAILURE_LINE } from './plan-deck-view';

type Q<T> = {
  data: T | undefined;
  isError: boolean;
  isSuccess: boolean;
  isFetching: boolean;
  dataUpdatedAt: number;
  error: unknown;
  refetch: () => Promise<unknown>;
};
const q = <T>(data: T | undefined, over: Partial<Q<T>> = {}): Q<T> => ({
  data,
  isError: false,
  isSuccess: data !== undefined,
  isFetching: false,
  dataUpdatedAt: 0,
  error: null,
  refetch: vi.fn(() => Promise.resolve({ data, isSuccess: data !== undefined })),
  ...over,
});

type Mocks = {
  newDraftError: Error | null;
  newDraftPending: boolean;
  detail: unknown;
  plan: unknown;
  drift: unknown;
  generate: {
    isPending: boolean;
    isSuccess: boolean;
    error: unknown;
    mutate: ReturnType<typeof vi.fn>;
    reset: ReturnType<typeof vi.fn>;
  };
  pdf: { isPending: boolean; mutateAsync: ReturnType<typeof vi.fn> };
  patch: {
    isPending: boolean;
    mutateAsync: ReturnType<typeof vi.fn>;
  };
  newMeal: ReturnType<typeof vi.fn>;
  addSnack: ReturnType<typeof vi.fn>;
  overlay: unknown;
  saving: boolean;
  discard: {
    isPending: boolean;
    isSuccess: boolean;
    mutateAsync: ReturnType<typeof vi.fn>;
    reset: ReturnType<typeof vi.fn>;
  };
  meals: {
    isPending: boolean;
    isSuccess: boolean;
    error: unknown;
    mutate: ReturnType<typeof vi.fn>;
    reset: ReturnType<typeof vi.fn>;
  };
  listen: ReturnType<typeof vi.fn>;
  push: ReturnType<typeof vi.fn>;
  diffFor: Mock<(id: string | null) => void>;
  planFor: Mock<(id: string | null) => void>;
  publish: ReturnType<typeof vi.fn>;
  prefetch: Mock<(href: string | null) => void>;
};
const m = vi.hoisted((): Mocks => ({
  newDraftError: null,
  newDraftPending: false,
  detail: undefined,
  plan: undefined,
  drift: undefined,
  generate: { isPending: false, isSuccess: false, error: null, mutate: vi.fn(), reset: vi.fn() },
  pdf: { isPending: false, mutateAsync: vi.fn() },
  patch: { isPending: false, mutateAsync: vi.fn() },
  newMeal: vi.fn(),
  addSnack: vi.fn(),
  overlay: null,
  saving: false,
  discard: { isPending: false, isSuccess: false, mutateAsync: vi.fn(), reset: vi.fn() },
  meals: { isPending: false, isSuccess: false, error: null, mutate: vi.fn(), reset: vi.fn() },
  listen: vi.fn(),
  push: vi.fn(),
  diffFor: vi.fn(),
  planFor: vi.fn(),
  publish: vi.fn(),
  prefetch: vi.fn(),
}));

vi.mock('react', async () => (await import('../../glass-deck/fake-react-test-runtime')).fakeReact);
vi.mock('../shell/use-app-router', () => ({ useAppRouter: () => ({ push: m.push }) }));
vi.mock('../shell/use-route-prefetch', () => ({ useRoutePrefetch: m.prefetch }));
const signedIn = vi.hoisted(() => ({ getItem: () => '1' }));
vi.mock('@gymos/platform', () => ({ downloadBlob: vi.fn(), isWeb: false, storage: signedIn }));
vi.mock('@gymos/ui', () => ({ useReducedMotion: () => false }));
vi.mock('../../api', async () => ({
  pickPreferredPlanId: (await import('../../api/preferred-plan')).pickPreferredPlanId,
  useClientDetail: () => m.detail,
  usePlan: (id: string | null) => {
    m.planFor(id);
    return m.plan;
  },
  usePlanDrift: () => m.drift,
  usePlanDiff: (id: string | null) => {
    m.diffFor(id);
    return {
      data: id === null ? undefined : { planId: id, live: null, entries: [] },
      isError: false,
      isFetching: false,
      error: null,
      refetch: vi.fn(() => Promise.resolve()),
    };
  },
  useGeneratePlan: () => m.generate,
  useStartNewDraft: () => ({
    isPending: m.newDraftPending,
    isSuccess: false,
    error: m.newDraftError,
    data: undefined,
    mutate: vi.fn(),
    reset: vi.fn(),
  }),
  useDownloadDietPlanPdf: () => m.pdf,
  useEditPlan: () => m.patch,
  useCheckPlan: () => ({ mutateAsync: vi.fn(() => new Promise(() => undefined)) }),
  usePublishPlan: () => ({ isPending: false, mutateAsync: m.publish }),
  usePlanSaving: () => m.saving,
  useRegenerateMeal: () => ({ mutateAsync: m.newMeal }),
  useDiscardPlan: () => m.discard,
  useAddSnack: () => ({ mutateAsync: m.addSnack }),
  useRemoveSnack: () => ({ mutateAsync: vi.fn() }),
  useMe: () => ({ data: { userId: 'coach-1' } }),
  useReplaceMeals: () => m.meals,
}));
vi.mock('./use-plan-deck-results', () => ({ usePlanDeckResults: () => new Map() }));
vi.mock('./use-plan-deck-version', () => ({
  usePlanDeckVersion: () => ({ shown: null, open: false, show: vi.fn(), close: vi.fn() }),
}));
vi.stubGlobal('document', {
  addEventListener: m.listen,
  removeEventListener: vi.fn(),
  querySelector: () => m.overlay,
});

const { usePlanDeck } = await import('./use-plan-deck');

const detail = {
  client: { id: 'c1', name: 'Demo client' },
  goal: { id: 'g1' },
  dietaryProfile: null,
  plans: [{ id: 'p1', status: 'DRAFT' }],
} as unknown as ClientDetail;
const planOf = (items: PlanWithItems['items']): PlanWithItems =>
  ({
    plan: {
      id: 'p1',
      generationId: 'g1',
      version: 1,
      title: null,
      status: 'DRAFT',
      targets: { kcal: 2000, proteinG: 150, carbsG: 200, fatG: 70, fiberG: 30 },
      publishedAt: null,
      createdAt: '2026-12-11T09:00:00+05:00',
      checkIn: null,
      startedFrom: null,
    },
    items,
    meals: [{ mealIndex: 0, mealSlot: 'breakfast', share: 0.25, aboutKcal: 500 }],
  }) as unknown as PlanWithItems;
const empty = planOf([]);
const filled = planOf([
  {
    id: 'i1',
    day: 1,
    mealIndex: 0,
    mealSlot: 'breakfast',
    mealName: 'x',
    foodName: 'oats',
    foodId: 'f1',
    portionGrams: 50,
    unit: { name: 'g', grams: 1, step: 10, max: null, maxGrams: null },
    amount: 50,
    macros: { kcal: 190, proteinG: 1, fatG: 1, carbsG: 1 },
    macrosSource: 'food_db',
    prepNotes: null,
    position: 0,
  },
]);
const driftOf = (options: PlanDrift['options']): PlanDrift => ({
  planId: 'p1',
  kcalTolerancePct: 5,
  macroTolerancePct: 5,
  options,
  optionsInRange: 0,
  allergens: { solvedWith: [], checkedAgainst: [], conflicts: [] },
  ruleConflicts: [],
});
// What the empty draft's drift said: one empty option, which does not describe the filled draft's items.
const staleDrift = driftOf([]);
const freshDrift = driftOf([
  {
    mealIndex: 0,
    mealSlot: 'breakfast',
    option: 1,
    aboutKcal: 500,
    kcal: 190,
    proteinG: 1,
    fatG: 1,
    carbsG: 1,
    fiberG: 0,
    empty: false,
    offPct: -62,
    inRange: false,
  },
]);

type Held = { ok: () => void; fail: (cause: unknown) => void };
const holds = new Map<unknown, Held[]>();
const heldSave = () => {
  const calls: Held[] = [];
  const save = vi.fn(
    (sent?: { onSaved?: () => void }) =>
      new Promise<void>((resolve, reject) => {
        calls.push({
          ok: () => {
            sent?.onSaved?.();
            resolve();
          },
          fail: reject,
        });
      }),
  );
  holds.set(save, calls);
  return save;
};
const settled = () => new Promise((resolve) => setTimeout(resolve, 0));
const answered = (save: ReturnType<typeof vi.fn>, call = 0) => {
  const held = holds.get(save)?.[call];
  if (held === undefined) throw new Error(`no save ${call}`);
  return {
    onSuccess: () => {
      held.ok();
      return settled();
    },
    onError: (cause: unknown) => {
      held.fail(cause);
      return settled();
    },
  };
};

beforeEach(() => {
  resetRuntime();
  m.newDraftError = null;
  m.newDraftPending = false;
  m.saving = false;
  Object.assign(document, { body: {}, activeElement: null });
  m.listen.mockClear();
  m.push.mockClear();
  m.diffFor.mockClear();
  m.detail = q(detail);
  m.plan = q(empty);
  m.drift = q(staleDrift);
  m.generate = { isPending: false, isSuccess: false, error: null, mutate: vi.fn(), reset: vi.fn() };
  m.pdf = { isPending: false, mutateAsync: vi.fn() };
  m.publish = heldSave();
  m.patch = { isPending: false, mutateAsync: heldSave() };
  m.overlay = null;
  m.discard = { isPending: false, isSuccess: false, mutateAsync: heldSave(), reset: vi.fn() };
  m.meals = { isPending: false, isSuccess: false, error: null, mutate: vi.fn(), reset: vi.fn() };
});

const AT = { top: 70, end: 32 };
const hook = () => render(() => usePlanDeck('c1'));

describe('usePlanDeck: a generate on an empty draft (O17)', () => {
  it('holds the generating look through the stale-refetch window, then shows the draft', () => {
    expect(hook().state.kind).toBe('none');
    // The server answered; the plan and drift reads still hold the empty draft and are being read again.
    m.generate.isSuccess = true;
    m.plan = q(empty, { isFetching: true });
    m.drift = q(staleDrift, { isFetching: true });
    expect(hook().state.kind).toBe('generating');
    // The plan arrived first; the drift is still the old one.
    m.plan = q(filled);
    expect(hook().state.kind).toBe('generating');
    m.drift = q(freshDrift);
    const done = hook();
    expect(done.state.kind).toBe('plan');
    commit();
    expect(m.generate.reset).toHaveBeenCalled();
  });
  it('reads that still disagree once nothing is fetching are the error note, not a crash in render', () => {
    m.plan = q(filled);
    m.drift = q(staleDrift);
    const s = hook().state;
    expect(s).toMatchObject({ kind: 'error', failure: 'mismatch' });
  });
});

describe('usePlanDeck: generate requests', () => {
  beforeEach(() => {
    m.detail = q({ ...detail, plans: [] });
  });
  it('Try again after a failure sends the reason given at the safety gate again', () => {
    hook().gate.set('Cleared by a physician letter');
    hook().onOverride();
    expect(m.generate.mutate).toHaveBeenLastCalledWith(
      expect.objectContaining({ reason: 'Cleared by a physician letter' }),
    );
    m.generate.error = new ApiError(422, 'SOLVER_FAILED', 'Plan generation failed');
    const failed = hook();
    expect(failed.state.kind).toBe('failed');
    failed.onRetryGenerate();
    expect(m.generate.mutate).toHaveBeenCalledTimes(2);
    expect(m.generate.mutate).toHaveBeenLastCalledWith(
      expect.objectContaining({ reason: 'Cleared by a physician letter' }),
    );
  });
  it('a second submit while a generate is out sends nothing', () => {
    m.generate.isPending = true;
    hook().onGenerate();
    expect(m.generate.mutate).not.toHaveBeenCalled();
  });
});

describe('usePlanDeck: Escape', () => {
  it('listens once, not again on every render', () => {
    hook();
    commit();
    hook();
    commit();
    expect(m.listen).toHaveBeenCalledTimes(1);
  });
});

describe('usePlanDeck: failures are logged with their context', () => {
  it('a failed read, and a generate that failed before the server answered; not a server refusal', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    m.detail = q(undefined, { isError: true, error: new TypeError('Failed to fetch') });
    hook();
    commit();
    expect(log).toHaveBeenCalledWith(
      '[plan.read] failed',
      expect.objectContaining({ clientId: 'c1', failure: 'offline' }),
    );
    log.mockClear();
    resetRuntime();
    m.detail = q({ ...detail, plans: [] });
    m.generate.error = new ApiError(422, 'SOLVER_FAILED', 'Plan generation failed');
    hook();
    commit();
    expect(log).not.toHaveBeenCalled();
    resetRuntime();
    m.generate.error = new Error('boom');
    hook();
    commit();
    expect(log).toHaveBeenCalledWith(
      '[plan.generate] failed before the server answered',
      expect.objectContaining({ clientId: 'c1', network: false }),
    );
    log.mockRestore();
  });
  it('a generate whose draft the client does not list lets go and logs, instead of holding forever', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    m.detail = q({ ...detail, plans: [] });
    m.generate.isSuccess = true;
    expect(hook().state.kind).toBe('none');
    commit();
    expect(m.generate.reset).toHaveBeenCalled();
    expect(log).toHaveBeenCalledWith('[plan.generate] answered, but the client lists no plan', {
      clientId: 'c1',
    });
    log.mockRestore();
  });
});

describe('usePlanDeck: a failed PDF download is shown and logged', () => {
  it('logs the plan id and the cause, then shows the error line', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    m.plan = q(filled);
    m.drift = q(freshDrift);
    const cause = new Error('boom');
    m.pdf.mutateAsync = heldSave();
    hook().more.onRow('pdf');
    await answered(m.pdf.mutateAsync).onError(cause);
    expect(log).toHaveBeenCalledWith('[plan.pdf] download failed', { planId: 'p1', cause });
    expect(hook().pdfError).not.toBeNull();
    log.mockRestore();
  });
});

describe('usePlanDeck: the option tabs (17.6)', () => {
  const twoOptions = planOf([
    ...filled.items,
    { ...filled.items[0], id: 'i2', day: 2, foodName: 'eggs' },
  ] as PlanWithItems['items']);
  const drift2 = driftOf([
    ...freshDrift.options,
    { ...freshDrift.options[0], option: 2 },
  ] as PlanDrift['options']);
  const setup = () => {
    m.plan = q(twoOptions);
    m.drift = q(drift2);
  };
  it('every meal opens on option A, and the slide is unset', () => {
    setup();
    const h = hook();
    const meal = h.view?.meals[0];
    if (meal === undefined) throw new Error('no meal');
    expect(h.options.chosen(meal)).toBe(meal.options[0]?.key);
    expect(h.options.slide(meal.key)).toBeNull();
  });
  it('choosing B slides right and says "{Meal}, option B"; going back slides left', () => {
    setup();
    const meal = hook().view?.meals[0];
    if (meal === undefined) throw new Error('no meal');
    const b = meal.options[1]?.key ?? '';
    hook().options.choose(meal, b);
    const h = hook();
    expect(h.options.chosen(meal)).toBe(b);
    expect(h.options.slide(meal.key)).toBe('r');
    expect(h.say.text).toBe(`${meal.name}, option B`);
    h.options.choose(meal, meal.options[0]?.key ?? '');
    const back = hook();
    expect(back.options.slide(meal.key)).toBe('l');
    expect(back.say.text).toBe(`${meal.name}, option A`);
  });
  it('choosing the option already shown says and changes nothing', () => {
    setup();
    const meal = hook().view?.meals[0];
    if (meal === undefined) throw new Error('no meal');
    hook().options.choose(meal, meal.options[0]?.key ?? '');
    const h = hook();
    expect(h.say.n).toBe(0);
    expect(h.options.slide(meal.key)).toBeNull();
  });
  it('a chosen key the plan no longer holds falls back to A', () => {
    setup();
    const meal = hook().view?.meals[0];
    if (meal === undefined) throw new Error('no meal');
    hook().options.choose(meal, meal.options[1]?.key ?? '');
    const gone = { ...meal, options: [meal.options[0]] } as typeof meal;
    expect(hook().options.chosen(gone)).toBe(meal.options[0]?.key);
  });
});

describe('usePlanDeck: an option acted on is the one on screen', () => {
  const option = (day: number, id: string) =>
    ({ ...filled.items[0], id, day, foodId: `f-${id}` }) as PlanWithItems['items'][number];
  const drift3 = driftOf(
    [1, 2, 3].map((n) => ({ ...freshDrift.options[0], option: n })) as PlanDrift['options'],
  );
  const firstGone = planOf([option(1, 'b'), option(2, 'c')]);
  const opened = (key: string) => {
    m.plan = q(planOf([option(1, 'a'), option(2, 'b'), option(3, 'c')]));
    m.drift = q(drift3);
    hook();
    commit();
    hook().sheet.show(key);
  };
  const press = () => {
    hook().edit.startAdd();
    hook().edit.newMeal();
    hook().sheet.remove();
    return hook();
  };
  it('waits while the page still draws the plan from before', () => {
    opened('0.2');
    m.plan = q(firstGone);
    m.drift = q(drift3, { isFetching: true });
    const h = press();
    expect(h.sheet.shown?.rows[0]?.id).toBe('b');
    expect(h.edit).toMatchObject({ waits: true, pick: null, renew: null });
    expect(h.adding.remove.open).toBe(false);
    const meal = h.view?.meals[0];
    if (meal === undefined) throw new Error('no meal');
    expect(h.adding.workOf(meal).held).toBe(true);
    h.adding.show(meal.key);
    expect(hook().adding.choice.open).toBe(false);
  });
  it('a question or a search that was already open sends nothing', () => {
    opened('0.2');
    m.patch.mutateAsync.mockClear();
    hook().sheet.remove();
    hook().edit.startAdd();
    m.plan = q(firstGone);
    m.drift = q(drift3, { isFetching: true });
    hook();
    commit();
    expect(hook().adding.remove.open).toBe(true);
    hook().adding.remove.act();
    hook().edit.choose({ id: 'f9', name: 'egg', unit: filled.items[0]?.unit } as never);
    expect(m.patch.mutateAsync).not.toHaveBeenCalled();
    const moved = 'This plan was changed somewhere else, so it was loaded again.';
    expect(hook().adding.remove).toMatchObject({ open: true, moved: true, error: moved });
    expect(hook().edit.notice).toBe(moved);
  });
  it('works again once the new plan is drawn', () => {
    opened('0.2');
    m.plan = q(firstGone);
    m.drift = q(drift3, { isFetching: true });
    hook();
    m.drift = q(drift3);
    expect(hook().edit.waits).toBe(false);
    hook().edit.startAdd();
    expect(hook().sheet.shown?.rows[0]?.id).toBe('c');
    expect(hook().edit.pick?.to.key).toBe('0.2');
  });
  it('a range check that is late for the plan on screen holds nothing back', () => {
    opened('0.2');
    m.drift = q(drift3, { isFetching: true });
    expect(hook().edit.waits).toBe(false);
  });
  it('an option being built by hand takes its next food meanwhile', () => {
    m.plan = q(planOf([option(1, 'a')]));
    m.drift = q(freshDrift);
    hook();
    commit();
    hook().adding.show('0');
    hook().adding.choice.self();
    m.plan = q(planOf([option(1, 'a'), option(2, 'new')]));
    m.drift = q(drift3);
    m.patch.mutateAsync.mockReturnValue(new Promise(() => undefined));
    expect(hook().sheet).toMatchObject({ fresh: true, open: true });
    hook().edit.choose({ id: 'f9', name: 'egg', unit: filled.items[0]?.unit } as never);
    expect(m.patch.mutateAsync).not.toHaveBeenCalled();
    expect(hook().bar).toMatchObject({ kind: 'waiting', line: '1 unsaved change' });
  });
});

describe('usePlanDeck: a new plan after a discarded draft', () => {
  it('starts with no name and no reason, so the safety gate asks again', () => {
    m.detail = q({ ...detail, plans: [] });
    hook().planName.set('Ramadan plan');
    m.generate.error = new ApiError(403, 'BLOCKED_REQUIRES_OVERRIDE', 'Safety gate');
    hook().gate.set('Cleared by a physician letter');
    hook().onOverride();
    m.generate.error = null;
    m.generate.isSuccess = true;
    m.detail = q(detail);
    m.plan = q(filled);
    m.drift = q(freshDrift);
    hook();
    commit();
    m.generate.isSuccess = false;
    m.detail = q({ ...detail, plans: [] });
    const again = hook();
    expect(again.planName.value).toBe('');
    expect(again.gate.value).toBe('');
    again.onGenerate();
    expect(Object.keys(m.generate.mutate.mock.lastCall?.[0] as object)).toEqual(['idempotencyKey']);
  });
});

describe('usePlanDeck: a retried generate never makes a second draft (owner, PR 440)', () => {
  beforeEach(() => {
    m.detail = q({ ...detail, plans: [] });
  });
  const keyOf = (call: number) =>
    (m.generate.mutate.mock.calls[call]?.[0] as { idempotencyKey?: string }).idempotencyKey;
  it('Try again after a lost answer sends the same key; a new name is a new request', () => {
    hook().onGenerate();
    m.generate.error = new TypeError('Failed to fetch');
    hook().onRetryGenerate();
    expect(keyOf(0)).toEqual(expect.any(String));
    expect(keyOf(1)).toBe(keyOf(0));
    m.generate.error = null;
    hook().planName.set('Ramadan plan');
    hook().onGenerate();
    expect(keyOf(2)).not.toBe(keyOf(0));
  });
  it('a new override reason is a new request too, and its Try again keeps that key', () => {
    hook().onGenerate();
    m.generate.error = new ApiError(403, 'BLOCKED_REQUIRES_OVERRIDE', 'Safety gate');
    hook().gate.set('Cleared by a physician letter');
    hook().onOverride();
    expect(keyOf(1)).not.toBe(keyOf(0));
    m.generate.error = new TypeError('Failed to fetch');
    hook().onRetryGenerate();
    expect(keyOf(2)).toBe(keyOf(1));
  });
  it('after a generate succeeds, the next one is a new request', () => {
    hook().onGenerate();
    // The draft arrived and was read: the finished request is let go.
    m.generate.isSuccess = true;
    m.detail = q(detail);
    m.plan = q(filled);
    m.drift = q(freshDrift);
    hook();
    commit();
    m.generate.isSuccess = false;
    m.detail = q({ ...detail, plans: [] });
    hook().onGenerate();
    expect(keyOf(1)).not.toBe(keyOf(0));
  });
  it('a lost answer whose draft arrived is let go too: name, reason, key and error (Review K, 648-1)', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    hook().planName.set('Ramadan plan');
    hook().gate.set('Cleared by a physician letter');
    hook().onOverride();
    m.generate.error = new TypeError('Failed to fetch');
    m.detail = q(detail);
    m.plan = q(filled);
    m.drift = q(freshDrift);
    hook();
    commit();
    expect(m.generate.reset).toHaveBeenCalled();
    expect(hook().say.text).toBe('The draft is ready to review.');
    m.generate.error = null;
    m.detail = q({ ...detail, plans: [] });
    expect(hook()).toMatchObject({ planName: { value: '' }, gate: { value: '' } });
    hook().onGenerate();
    expect(keyOf(1)).not.toBe(keyOf(0));
    expect(m.generate.mutate.mock.calls[1]?.[0]).not.toHaveProperty('reason');
  });
});

describe('usePlanDeck: navigation goes through the app router, so it carries its transition type (PR 508)', () => {
  it('Back opens the client page; the notes open the goal and the dietary profile', () => {
    hook().onBack();
    expect(m.push).toHaveBeenLastCalledWith('/clients/c1/meal-plan');
    const h = hook();
    h.go(h.hrefs.goal);
    expect(m.push).toHaveBeenLastCalledWith('/clients/c1/goal/new');
    h.go(h.hrefs.diet);
    expect(m.push).toHaveBeenLastCalledWith('/clients/c1/dietary');
  });
  it('More opens its menu; "Edit in the classic editor" closes it and opens the old editor on its own route (O404)', () => {
    hook().more.show(AT);
    expect(hook().more.open).toBe(true);
    hook().more.onRow('classic');
    expect(m.push).toHaveBeenLastCalledWith('/clients/c1/plan/classic');
    expect(hook().more.open).toBe(false);
  });
  it('prefetches the classic editor when the More menu draws, and nothing before', () => {
    m.prefetch.mockClear();
    hook();
    expect(m.prefetch).toHaveBeenLastCalledWith(null);
    hook().more.show(AT);
    hook();
    expect(m.prefetch).toHaveBeenLastCalledWith('/clients/c1/plan/classic');
  });
});

describe('usePlanDeck: the changes from the live version (direction A, O401)', () => {
  it('are read for a draft only', () => {
    m.plan = q(filled);
    m.drift = q(freshDrift);
    expect(hook().state.kind).toBe('plan');
    expect(m.diffFor).toHaveBeenLastCalledWith('p1');
    m.plan = q({ ...filled, plan: { ...filled.plan, status: 'PUBLISHED' } });
    hook();
    expect(m.diffFor).toHaveBeenLastCalledWith(null);
  });
});

const lost = new TypeError('Failed to fetch');

const showNewerDraft = () => {
  const newer = { ...filled, plan: { ...filled.plan, id: 'p9', version: 9 } };
  const [draft] = detail.plans;
  if (draft === undefined) throw new Error('the fixture has no plan');
  m.detail = q({ ...detail, plans: [{ ...draft, id: 'p9', version: 9 }, draft] });
  m.plan = q(newer);
  m.drift = q({ ...freshDrift, planId: 'p9' });
};

describe('usePlanDeck: renaming a draft (5.10)', () => {
  afterEach(() => onlineManager.setOnline(true));
  beforeEach(() => {
    m.plan = q(filled);
    m.drift = q(freshDrift);
    hook().more.show(AT);
    hook().more.onRow('rename');
  });
  it('the menu closes and the sheet opens on the current name, with the version as its placeholder', () => {
    const h = hook();
    expect(h.more.open).toBe(false);
    expect(h.draft.rename).toMatchObject({ open: true, value: '', version: 1 });
  });
  it('saves the trimmed name, closes and says it', async () => {
    hook().draft.rename.set('  Ramadan plan ');
    hook().draft.rename.save();
    expect(m.patch.mutateAsync.mock.calls[0]?.[0]).toMatchObject({
      planId: 'p1',
      ops: [{ op: 'set-title', title: 'Ramadan plan' }],
    });
    await answered(m.patch.mutateAsync).onSuccess();
    expect(hook().draft.rename.open).toBe(false);
    expect(hook().say.text).toBe('Plan named Ramadan plan.');
  });
  it('the same name again closes without a request', () => {
    hook().draft.rename.save();
    expect(m.patch.mutateAsync).not.toHaveBeenCalled();
    expect(hook().draft.rename.open).toBe(false);
  });
  it('while a save is out, a second save, Escape and Cancel do nothing', () => {
    hook().draft.rename.set('Cut');
    m.patch.isPending = true;
    hook().draft.rename.save();
    hook().draft.rename.close();
    expect(m.patch.mutateAsync).not.toHaveBeenCalled();
    expect(hook().draft.rename).toMatchObject({ open: true, saving: true });
  });
  it('a dropped connection keeps the sheet and the typed name, says so and logs it', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    onlineManager.setOnline(false);
    hook().draft.rename.set('Cut');
    hook().draft.rename.save();
    await answered(m.patch.mutateAsync).onError(lost);
    expect(hook().draft.rename).toMatchObject({
      open: true,
      value: 'Cut',
      error: '',
      failure: { words: 'The connection dropped. Try again.', isUnsure: false, attempt: 1 },
    });
    hook().draft.rename.save();
    expect(hook().draft.rename.failure).toMatchObject({ attempt: 1 });
    await answered(m.patch.mutateAsync, 1).onError(lost);
    expect(hook().draft.rename.failure).toMatchObject({ attempt: 2 });
    hook().draft.rename.set('Cuts');
    expect(hook().draft.rename.failure).toBeNull();
    expect(log).toHaveBeenCalledWith('[plan.rename] failed', {
      clientId: 'c1',
      planId: 'p1',
      cause: lost,
    });
    log.mockRestore();
  });
  it('an answer nobody got says the name may not be saved, and stays unsure until one comes', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const unsure = {
      words: 'The name may not be saved. Try again.',
      isUnsure: true,
    };
    const fail = async (call: number, cause: unknown) => {
      hook().draft.rename.save();
      await answered(m.patch.mutateAsync, call).onError(cause);
      return hook().draft.rename.failure;
    };
    hook().draft.rename.set('Cut');
    expect(await fail(0, lost)).toMatchObject({ ...unsure, attempt: 1 });
    expect(await fail(1, new ApiError(500, 'INTERNAL', 'x'))).toMatchObject({
      ...unsure,
      attempt: 2,
    });
    onlineManager.setOnline(false);
    expect(await fail(2, lost)).toMatchObject({ ...unsure, attempt: 3 });
    onlineManager.setOnline(true);
    expect(await fail(3, new ApiError(403, 'FORBIDDEN', 'x'))).toMatchObject({
      words: 'Something went wrong. Try again.',
      isUnsure: false,
    });
    log.mockRestore();
  });
  it('closing the sheet reads the plan again only when a name may have been saved', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const read = (m.plan as Q<PlanWithItems>).refetch;
    hook().draft.rename.set('Cut');
    hook().draft.rename.save();
    await answered(m.patch.mutateAsync).onError(new ApiError(403, 'FORBIDDEN', 'x'));
    hook().draft.rename.close();
    expect(read).not.toHaveBeenCalled();
    hook().draft.rename.show();
    hook().draft.rename.set('Cut');
    hook().draft.rename.save();
    await answered(m.patch.mutateAsync, 1).onError(lost);
    hook().draft.rename.set('Cuts');
    hook().draft.rename.close();
    expect(read).toHaveBeenCalledOnce();
    expect(hook().draft.rename.open).toBe(false);
    log.mockRestore();
  });
  it('the old name typed back after an unsure save is sent, because the new one may be saved', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    hook().draft.rename.set('Cut');
    hook().draft.rename.save();
    await answered(m.patch.mutateAsync).onError(lost);
    hook().draft.rename.set('');
    hook().draft.rename.save();
    expect(m.patch.mutateAsync.mock.calls[1]?.[0]).toMatchObject({
      planId: 'p1',
      ops: [{ op: 'set-title', title: '' }],
    });
    log.mockRestore();
  });
  it('a save that was out when the connection went is unsure', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    hook().draft.rename.set('Cut');
    hook().draft.rename.save();
    onlineManager.setOnline(false);
    await answered(m.patch.mutateAsync).onError(lost);
    expect(hook().draft.rename.failure).toMatchObject({ isUnsure: true });
    log.mockRestore();
  });
  it('a plan published somewhere else is read again, and the sheet stays to say so (17.7)', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    hook().draft.rename.set('Cut');
    hook().draft.rename.save();
    await answered(m.patch.mutateAsync).onError(new ApiError(422, 'PLAN_NOT_EDITABLE', 'x'));
    expect(hook().draft.rename).toMatchObject({
      open: true,
      moved: true,
      error: 'This plan was changed somewhere else, so it was loaded again.',
    });
    expect((m.plan as Q<PlanWithItems>).refetch).toHaveBeenCalled();
    expect((m.detail as Q<ClientDetail>).refetch).toHaveBeenCalled();
    hook().draft.rename.save();
    expect(m.patch.mutateAsync).toHaveBeenCalledTimes(1);
    expect(hook().draft.rename.open).toBe(false);
    log.mockRestore();
  });
  it('a newer draft that takes over the page never gets the name typed for this one', () => {
    hook().draft.rename.set('Cut');
    showNewerDraft();
    hook().draft.rename.save();
    expect(m.patch.mutateAsync.mock.calls[0]?.[0]).toMatchObject({ planId: 'p1' });
  });
});

describe('usePlanDeck: new meals for the whole draft (O497, 10.2 item 7)', () => {
  const sent = {
    planId: 'p1',
    generationId: 'g1',
    shown: [{ id: 'i1', foodId: 'f1', portionGrams: 50 }],
  };
  const draw = () => {
    for (let i = 0; i < 3; i += 1) {
      hook();
      commit();
    }
  };
  const settle = (over: Partial<Mocks['meals']>) => {
    Object.assign(m.meals, { isPending: false, isSuccess: false, error: null }, over);
    m.meals.reset.mockImplementation(() =>
      Object.assign(m.meals, { isSuccess: false, error: null }),
    );
    hook();
    commit();
    return hook();
  };
  beforeEach(() => {
    m.plan = q(filled);
    m.drift = q(freshDrift);
    hook().more.show(AT);
    draw();
    hook().more.onRow('meals');
  });
  it('asks first: keeping the draft sends nothing', () => {
    expect(hook()).toMatchObject({ more: { open: false }, meals: { open: true } });
    hook().meals.keep();
    expect(hook().meals.open).toBe(false);
    expect(m.meals.mutate).not.toHaveBeenCalled();
  });
  it('sends the plan on screen once, and the page shows the stage line until it is there', () => {
    hook().meals.act();
    expect(m.meals.mutate).toHaveBeenCalledWith(sent);
    m.meals.isPending = true;
    const busy = hook();
    expect(busy).toMatchObject({ state: { kind: 'generating' }, busy: true });
    expect(busy.meals.open).toBe(false);
    busy.meals.act();
    expect(m.meals.mutate).toHaveBeenCalledTimes(1);
  });
  it('sends the foods the question was asked about, not ones read since', () => {
    m.plan = q({
      ...filled,
      items: filled.items.map((i) => ({ ...i, foodId: 'f2', portionGrams: 80 })),
    });
    hook().meals.act();
    expect(m.meals.mutate).not.toHaveBeenCalled();
    draw();
    hook().meals.act();
    expect(m.meals.mutate).toHaveBeenCalledWith(sent);
  });
  it("waits for the coach's own edit, then sends what it saved", () => {
    m.saving = true;
    hook();
    commit();
    const waiting = hook();
    expect(waiting.meals.waits).toBe(true);
    waiting.meals.act();
    expect(m.meals.mutate).not.toHaveBeenCalled();
    m.saving = false;
    m.plan = q({ ...filled, items: filled.items.map((i) => ({ ...i, portionGrams: 80 })) });
    draw();
    hook().meals.act();
    expect(m.meals.mutate).toHaveBeenCalledWith({
      ...sent,
      shown: [{ id: 'i1', foodId: 'f1', portionGrams: 80 }],
    });
  });
  it('waits until what the server sent back is drawn, then sends what the coach can see', () => {
    m.saving = true;
    hook();
    commit();
    hook();
    m.saving = false;
    const [own] = filled.items;
    const both = [...filled.items, { ...own, id: 'i2', day: 2 }];
    m.drift = q(freshDrift, { isFetching: true });
    m.plan = q({ ...filled, items: both });
    hook();
    commit();
    const behind = hook();
    expect(behind.meals.waits).toBe(true);
    behind.meals.act();
    expect(m.meals.mutate).not.toHaveBeenCalled();
    m.drift = q(
      driftOf([...freshDrift.options, ...freshDrift.options.map((o) => ({ ...o, option: 2 }))]),
    );
    draw();
    expect(hook().meals.waits).toBe(false);
    hook().meals.act();
    expect(m.meals.mutate).toHaveBeenCalledWith({
      ...sent,
      shown: ['i1', 'i2'].map((id) => ({ ...sent.shown[0], id })),
    });
  });
  it('sends the foods drawn since, when the question opened before they were drawn', () => {
    hook().meals.keep();
    const [own] = filled.items;
    m.drift = q(freshDrift, { isFetching: true });
    m.plan = q({ ...filled, items: [...filled.items, { ...own, id: 'i2', day: 2 }] });
    draw();
    hook().more.show(AT);
    draw();
    hook().more.onRow('meals');
    draw();
    expect(hook().meals.waits).toBe(true);
    m.drift = q(
      driftOf([...freshDrift.options, ...freshDrift.options.map((o) => ({ ...o, option: 2 }))]),
    );
    draw();
    hook().meals.act();
    expect(m.meals.mutate).toHaveBeenCalledWith({
      ...sent,
      shown: ['i1', 'i2'].map((id) => ({ ...sent.shown[0], id })),
    });
  });
  it("shows the page's failure while the check after a save can't be read", () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(hook().meals).toMatchObject({ waits: false, error: '' });
    const [own] = filled.items;
    m.plan = q({ ...filled, items: [...filled.items, { ...own, id: 'i2', day: 2 }] });
    m.drift = q(freshDrift, { isFetching: true });
    draw();
    expect(hook().meals).toMatchObject({ waits: true, error: '' });
    m.drift = q(freshDrift, { isError: true, error: new TypeError('Failed to fetch') });
    draw();
    expect(hook()).toMatchObject({
      stale: true,
      meals: { waits: true, error: READ_FAILURE_LINE.again },
    });
    hook().meals.act();
    expect(m.meals.mutate).not.toHaveBeenCalled();
  });
  it('says the draft is ready once the new meals are drawn', () => {
    hook().meals.act();
    m.drift = q(freshDrift, { isFetching: true });
    m.plan = q({
      ...filled,
      plan: { ...filled.plan, generationId: 'g2' },
      items: [...filled.items, ...filled.items.map((i) => ({ ...i, id: 'i2', day: 2 }))],
    });
    const checking = settle({ isSuccess: true });
    commit();
    expect(checking.say.text).toBe('');
    expect(hook().say.text).toBe('');
    m.drift = q(
      driftOf([...freshDrift.options, ...freshDrift.options.map((o) => ({ ...o, option: 2 }))]),
    );
    hook();
    commit();
    hook();
    commit();
    expect(hook().say.text).toBe('The draft is ready to review.');
  });
  it.each([
    ['the new meals are there', () => settle({ isSuccess: true })],
    ['the draft is kept', () => hook().meals.keep()],
  ])('gives the focus to the title after the safety gate, once %s', (_name, leave) => {
    const focus = vi.fn();
    hook().meals.act();
    const error = new ApiError(403, 'BLOCKED_REQUIRES_OVERRIDE', 'x', 'PREGNANCY');
    const gate = settle({ error });
    commit();
    gate.refs.scroller.current = {
      querySelector: () => ({ focus }),
      scrollTo: vi.fn(),
      scrollTop: 0,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    } as unknown as HTMLElement;
    Object.assign(document, { activeElement: document.body });
    leave();
    hook();
    commit();
    expect(focus).toHaveBeenCalledTimes(1);
  });
  it("a new draft's reason note is said and takes the focus", () => {
    const focus = vi.fn();
    const before = hook();
    commit();
    before.refs.scroller.current = {
      querySelector: () => ({ focus }),
      scrollTo: vi.fn(),
      scrollTop: 0,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    } as unknown as HTMLElement;
    m.newDraftError = new ApiError(403, 'BLOCKED_REQUIRES_OVERRIDE', 'x', 'PREGNANCY');
    hook();
    commit();
    expect(focus).toHaveBeenCalledOnce();
    expect(hook().say.text).toBe(
      'A new draft is not started by itself for a client who is pregnant. Your reason is kept in the audit log.',
    );
  });
  it('keeping the live plan clears the reason note and focuses More (O834)', () => {
    const focus = vi.fn();
    const before = hook();
    commit();
    const querySelector = vi.fn(() => ({ focus }));
    before.refs.scroller.current = {
      querySelector,
      scrollTo: vi.fn(),
      scrollTop: 0,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    } as unknown as HTMLElement;
    m.newDraftError = new ApiError(403, 'BLOCKED_REQUIRES_OVERRIDE', 'x', 'PREGNANCY');
    hook().newDraft.keep();
    expect(querySelector).toHaveBeenLastCalledWith('[aria-label="More actions"]');
    expect(focus).toHaveBeenCalledOnce();
  });
  it('the waiting line of a new draft stops at Fitting portions (O834)', () => {
    vi.useFakeTimers();
    m.newDraftPending = true;
    hook();
    commit();
    vi.advanceTimersByTime(5000);
    expect(hook().stage).toBe(1);
    vi.useRealTimers();
  });
  it('the new meals arrive: every meal opens on option A and it is said once', () => {
    hook().meals.act();
    settle({ isSuccess: true });
    commit();
    const done = hook();
    expect(done.state.kind).toBe('plan');
    expect(done.say.text).toBe('The draft is ready to review.');
    expect(m.meals.reset).toHaveBeenCalledTimes(1);
  });
  it('a failure keeps the old meals, with its line in the head and in the log', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const error = new ApiError(422, 'SOLVER_FAILED', 'x');
    hook().meals.act();
    const failed = settle({ error });
    expect(failed.state.kind).toBe('plan');
    expect(failed.notice).toContain("The allowed foods cannot reach this goal's targets");
    expect(log).toHaveBeenCalledWith('[plan.replace-meals] failed', {
      clientId: 'c1',
      planId: 'p1',
      cause: error,
    });
    expect((m.plan as Q<PlanWithItems>).refetch).not.toHaveBeenCalled();
    log.mockRestore();
  });
  it('a lost answer reads the plan again; meals that did arrive count as done', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    hook().meals.act();
    const failed = settle({ error: new TypeError('Failed to fetch') });
    expect(failed.notice).toBe('The connection dropped before the draft arrived. Try again.');
    expect((m.plan as Q<PlanWithItems>).refetch).toHaveBeenCalled();
    m.plan = q({ ...filled, plan: { ...filled.plan, generationId: 'g2' } });
    hook();
    commit();
    hook();
    commit();
    const done = hook();
    expect(done.notice).toBeNull();
    expect(done.say.text).toBe('The draft is ready to review.');
    log.mockRestore();
  });
  it('meals somebody else replaced are read again, and the page says so', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    hook().meals.act();
    settle({ error: new ApiError(409, 'PLAN_CHANGED', 'x') });
    expect((m.plan as Q<PlanWithItems>).refetch).toHaveBeenCalled();
    m.plan = q({ ...filled, plan: { ...filled.plan, generationId: 'g2' } });
    hook();
    commit();
    expect(hook().notice).toBe('This plan was changed somewhere else, so it was loaded again.');
    log.mockRestore();
  });
  it('the safety gate asks for a reason and sends it with the same plan; the draft can be kept', () => {
    hook().meals.act();
    const error = new ApiError(403, 'BLOCKED_REQUIRES_OVERRIDE', 'x', 'PREGNANCY');
    const gate = settle({ error });
    expect(gate.state.kind).toBe('gate');
    gate.onOverride();
    expect(m.meals.mutate).toHaveBeenCalledTimes(1);
    hook().gate.set('Cleared by a doctor');
    hook().onOverride();
    expect(m.meals.mutate).toHaveBeenLastCalledWith({ ...sent, reason: 'Cleared by a doctor' });
    expect(m.generate.mutate).not.toHaveBeenCalled();
    hook().meals.keep();
    const kept = hook();
    expect(kept.state.kind).toBe('plan');
    expect(kept.gate.value).toBe('');
  });
});

describe('usePlanDeck: discarding a draft (5.12)', () => {
  beforeEach(() => {
    m.plan = q(filled);
    m.drift = q(freshDrift);
    hook().more.show(AT);
    hook().more.onRow('discard');
  });
  it('asks first: nothing is sent until the act, and keeping sends nothing', () => {
    expect(hook().draft.discard).toMatchObject({
      open: true,
      title: 'Discard draft version 1?',
      line: 'The client has no plan until you generate a new draft.',
    });
    hook().draft.discard.keep();
    expect(hook().draft.discard.open).toBe(false);
    expect(m.discard.mutateAsync).not.toHaveBeenCalled();
  });
  it('stays busy until the client has been read again, then closes and says it once', () => {
    hook().draft.discard.act();
    m.discard.isSuccess = true;
    m.detail = q(detail, { isFetching: true });
    expect(hook().draft.discard).toMatchObject({ open: true, busy: true });
    hook().draft.discard.keep();
    hook().draft.discard.act();
    expect(hook().draft.discard.open).toBe(true);
    expect(m.discard.mutateAsync).toHaveBeenCalledTimes(1);
    commit();
    m.detail = q({ ...detail, plans: [] });
    hook();
    commit();
    expect(m.discard.reset).toHaveBeenCalledTimes(1);
    m.discard.isSuccess = false;
    expect(hook().draft.discard.open).toBe(false);
    expect(hook().say.text).toBe('Draft discarded.');
  });
  it('discards the draft it names, also when a newer draft takes over the page', () => {
    showNewerDraft();
    expect(hook().view?.heading).toBe('Version 9');
    expect(hook().draft.discard.title).toBe('Discard draft version 1?');
    hook().draft.discard.act();
    expect(m.discard.mutateAsync.mock.calls[0]?.[0]).toBe('p1');
  });
  it('a draft that is already gone: the dialog stays to say so, and its button only closes', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    hook().draft.discard.act();
    await answered(m.discard.mutateAsync).onError(new ApiError(422, 'PLAN_NOT_DISCARDABLE', 'x'));
    expect(hook().draft.discard).toMatchObject({
      open: true,
      moved: true,
      error: 'This plan was changed somewhere else, so it was loaded again.',
    });
    hook().draft.discard.act();
    expect(m.discard.mutateAsync).toHaveBeenCalledTimes(1);
    expect(hook().draft.discard.open).toBe(false);
    log.mockRestore();
  });
  it('a failure keeps the dialog open with its line, and the act tries again', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    hook().draft.discard.act();
    await answered(m.discard.mutateAsync).onError(lost);
    expect(hook().draft.discard).toMatchObject({
      open: true,
      busy: false,
      failure: { words: 'The connection dropped. Try again.', isUnsure: true, attempt: 1 },
    });
    hook().draft.discard.act();
    expect(m.discard.mutateAsync).toHaveBeenCalledTimes(2);
    log.mockRestore();
  });
});

describe('usePlanDeck: a new meal that fails after its sheet was closed', () => {
  const failLate = async (cause: unknown) => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    m.plan = q(filled);
    m.drift = q(freshDrift);
    m.newMeal.mockRejectedValue(cause);
    hook().sheet.show('0.1');
    const h = hook();
    h.edit.newMeal();
    h.sheet.close();
    await settled();
  };
  it('opens its sheet again when nothing else is open', async () => {
    await failLate(lost);
    expect(hook().sheet.open).toBe(true);
  });
  it('never takes the place of what the coach has open', async () => {
    m.overlay = {};
    await failLate(lost);
    expect(hook().sheet.open).toBe(false);
  });
  it('a plan changed elsewhere is said on the page when no sheet can say it', async () => {
    m.overlay = {};
    await failLate(new ApiError(422, 'PLAN_NOT_EDITABLE', 'x'));
    expect(hook().notice).toBe('This plan was changed somewhere else, so it was loaded again.');
    m.overlay = null;
    hook().sheet.show('0.1');
    expect(hook().notice).toBeNull();
    expect(hook().edit.notice).not.toBe('');
  });
});

describe('usePlanDeck: reading the plan again (Review K, 638-1 and 646-2)', () => {
  const read = (at: number, over: Partial<Q<PlanWithItems>> = {}) => {
    m.plan = { ...q(filled, over), dataUpdatedAt: at };
  };
  const show = () => {
    const model = hook();
    commit();
    return model;
  };
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    m.drift = q(freshDrift);
    read(1);
    show().publish.show();
  });
  it('publish waits from the moment a read is asked for until it has answered, also offline', () => {
    expect(show().publish.waiting).toBe(false);
    show().retry();
    expect(show().publish.waiting).toBe(true);
    read(2);
    expect(show().publish.waiting).toBe(false);
  });
  it('a failed read keeps the plan and the open sheet, and says so until a read works', () => {
    show();
    read(1, { isError: true, error: new TypeError('Failed to fetch') });
    expect(show()).toMatchObject({ state: { kind: 'plan' }, stale: true, publish: { open: true } });
    read(2);
    expect(show()).toMatchObject({ stale: false, publish: { open: true } });
  });
});

describe('usePlanDeck: publishing the older of two drafts (O508)', () => {
  const plans = (...rows: [string, string][]) => {
    m.detail = q({
      ...detail,
      plans: rows.map(([id, status]) => ({
        id,
        status,
        version: 1,
        title: null,
        createdAt: '2026-12-11T09:00:00+05:00',
        publishedAt: '2026-12-11T09:00:00+05:00',
      })),
    });
  };
  const show = () => {
    const model = hook();
    commit();
    return model;
  };
  const publishP1 = () => {
    m.plan = q(filled);
    m.drift = q(freshDrift);
    plans(['p1', 'DRAFT']);
    show().publish.show();
    show().publish.tickOutside(true);
    show().publish.tickReviewed(true);
    show().publish.act();
    expect(m.publish).toHaveBeenCalled();
  };
  it('the page stays on the plan just published, not on the newer draft', () => {
    publishP1();
    plans(['p2', 'DRAFT'], ['p1', 'PUBLISHED']);
    show();
    expect(m.planFor).toHaveBeenLastCalledWith('p1');
  });
  it('a plan that was not published, or needs a review, is no reason to stay', () => {
    publishP1();
    plans(['p2', 'DRAFT'], ['p1', 'DRAFT']);
    show();
    expect(m.planFor).toHaveBeenLastCalledWith('p2');
    plans(['p3', 'NEEDS_REVIEW'], ['p1', 'SUPERSEDED']);
    show();
    expect(m.planFor).toHaveBeenLastCalledWith('p3');
  });
  it('after a refusal, the live plan the page moves to also says what happened to the draft (O580)', async () => {
    publishP1();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await answered(m.publish).onError(new ApiError(422, 'FOOD_RULE_CONFLICT', 'x'));
    plans(['p2', 'NEEDS_REVIEW'], ['p1', 'DRAFT']);
    m.plan = q({
      ...filled,
      plan: { ...filled.plan, id: 'p2', version: 2, status: 'NEEDS_REVIEW' },
    });
    m.drift = q({ ...freshDrift, planId: 'p2' });
    show();
    expect(show().view?.line).toEqual({
      warn: true,
      text: "The dietary profile changed. The plan is blocked until you review it. Version 1 wasn't published. It is still saved as a draft.",
    });
  });
  const refuseP1 = async () => {
    publishP1();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await answered(m.publish).onError(new ApiError(422, 'FOOD_RULE_CONFLICT', 'x'));
  };
  const liveP2 = () => {
    plans(['p2', 'PUBLISHED'], ['p1', 'DRAFT']);
    m.plan = q({ ...filled, plan: { ...filled.plan, id: 'p2', version: 2, status: 'PUBLISHED' } });
    m.drift = q({ ...freshDrift, planId: 'p2' });
  };
  const moveToLiveP2 = (activeElement: unknown) => {
    const focus = vi.fn();
    const body = {};
    Object.assign(document, { body, activeElement: activeElement ?? body });
    show().refs.scroller.current = { querySelector: () => ({ focus }) } as unknown as HTMLElement;
    show().publish.close();
    show();
    expect(focus).not.toHaveBeenCalled();
    liveP2();
    show();
    show();
    return focus;
  };
  it('after a refusal, focus lost with the draft goes to the title of the plan the page moves to', async () => {
    await refuseP1();
    expect(moveToLiveP2(null)).toHaveBeenCalledExactlyOnceWith({ preventScroll: true });
  });
  it('focus that is still on a control stays there', async () => {
    await refuseP1();
    expect(moveToLiveP2({ closest: () => null })).not.toHaveBeenCalled();
  });
  it('a refusal is forgotten once another publish starts', async () => {
    await refuseP1();
    m.publish.mockClear();
    m.plan = { ...q(filled), dataUpdatedAt: 2 };
    show().publish.tickOutside(true);
    show().publish.tickReviewed(true);
    show().publish.act();
    expect(m.publish).toHaveBeenCalledTimes(1);
    liveP2();
    show();
    expect(show().view?.line).toBeNull();
  });
  it('leaving Plan forgets the refusal, so coming back does not say it again', async () => {
    await refuseP1();
    liveP2();
    show();
    expect(show().say.text).toContain("wasn't published");
    const { n } = show().say;
    unmount();
    show();
    expect(show().say.n).toBe(n);
    expect(show().view?.line).toBeNull();
  });
  it('coming back to the page shows the newer draft (662-B1): Next hides a page, it does not remove it', () => {
    publishP1();
    plans(['p2', 'DRAFT'], ['p1', 'PUBLISHED']);
    show();
    expect(m.planFor).toHaveBeenLastCalledWith('p1');
    unmount();
    show();
    expect(m.planFor).toHaveBeenLastCalledWith('p2');
  });
});

describe('usePlanDeck: what a hidden page keeps (662-B1)', () => {
  const show = () => {
    const model = hook();
    commit();
    return model;
  };
  beforeEach(() => {
    m.detail = q(detail);
    m.plan = q(filled);
    m.drift = q(freshDrift);
  });
  it('comes back with the menu, the sheets and their ticks closed, and option A', () => {
    show().more.show({ top: 0, end: 0 });
    show().sheet.show('0.1');
    show().publish.show();
    show().publish.tickReviewed(true);
    show().draft.discard.show();
    expect(show()).toMatchObject({
      more: { open: true },
      sheet: { open: true },
      publish: { open: true },
      draft: { discard: { open: true } },
    });
    unmount();
    expect(show()).toMatchObject({
      more: { open: false },
      sheet: { open: false },
      publish: { open: false },
      draft: { discard: { open: false } },
    });
  });
  it('says an old line no more', () => {
    show().edit.notify('The plan changed.');
    expect(show().notice).toBe('The plan changed.');
    unmount();
    expect(show().notice).toBeNull();
  });
  it.each([
    ['an added snack', () => m.addSnack, () => show().snacks.add(), () => show().snacks.reason],
    [
      'one new meal',
      () => m.newMeal,
      () => {
        show().sheet.show('0.1');
        show().edit.newMeal();
      },
      () => show().edit.reason,
    ],
  ])('the reason box of %s shuts', async (_, send, start, box) => {
    m.plan = q({ ...filled, plan: { ...filled.plan, mealCount: 4 } });
    send().mockRejectedValue(new ApiError(403, 'BLOCKED_REQUIRES_OVERRIDE', 'x', 'UNDER_16'));
    start();
    await settled();
    expect(box().open).toBe(true);
    unmount();
    expect(box().open).toBe(false);
  });
  it('"Add a snack" waits while one new meal is made, also with the option closed', async () => {
    m.plan = q({ ...filled, plan: { ...filled.plan, mealCount: 4 } });
    m.newMeal.mockReturnValue(new Promise(() => undefined));
    show().sheet.show('0.1');
    show().edit.newMeal();
    await settled();
    show().sheet.close();
    expect(show().snacks).toMatchObject({ canAdd: true, isWaiting: true });
  });
  it('"Review and publish" takes no press while a snack is made', async () => {
    m.plan = q({ ...filled, plan: { ...filled.plan, mealCount: 4 } });
    m.addSnack.mockReturnValue(new Promise(() => undefined));
    show().snacks.add();
    await settled();
    show().review?.onPress();
    await settled();
    expect(show().publish.open).toBe(false);
  });
  it('keeps the name the coach is typing', () => {
    show().planName.set('Cut');
    show().draft.rename.show();
    show().draft.rename.set('Lean');
    unmount();
    expect(show().planName.value).toBe('Cut');
    expect(show().draft.rename).toMatchObject({ open: true, value: 'Lean' });
  });
});
