import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { ApiError } from '@gymos/contracts';
import type { ClientDetail, PlanDrift, PlanWithItems } from '@gymos/contracts';
import { commit, render, resetRuntime } from '../../glass-deck/fake-react-test-runtime';

type Q<T> = {
  data: T | undefined;
  isError: boolean;
  isFetching: boolean;
  error: unknown;
  refetch: () => void;
};
const q = <T>(data: T | undefined, over: Partial<Q<T>> = {}): Q<T> => ({
  data,
  isError: false,
  isFetching: false,
  error: null,
  refetch: vi.fn(),
  ...over,
});

type Mocks = {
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
  pdf: { isPending: boolean; mutate: ReturnType<typeof vi.fn> };
  listen: ReturnType<typeof vi.fn>;
  push: ReturnType<typeof vi.fn>;
  diffFor: Mock<(id: string | null) => void>;
  prefetch: Mock<(href: string | null) => void>;
};
const m = vi.hoisted((): Mocks => ({
  detail: undefined,
  plan: undefined,
  drift: undefined,
  generate: { isPending: false, isSuccess: false, error: null, mutate: vi.fn(), reset: vi.fn() },
  pdf: { isPending: false, mutate: vi.fn() },
  listen: vi.fn(),
  push: vi.fn(),
  diffFor: vi.fn(),
  prefetch: vi.fn(),
}));

vi.mock('react', async () => (await import('../../glass-deck/fake-react-test-runtime')).fakeReact);
vi.mock('../shell/use-app-router', () => ({ useAppRouter: () => ({ push: m.push }) }));
vi.mock('../shell/use-route-prefetch', () => ({ useRoutePrefetch: m.prefetch }));
vi.mock('@gymos/platform', () => ({ downloadBlob: vi.fn() }));
vi.mock('@gymos/ui', () => ({ useReducedMotion: () => false }));
vi.mock('../../api', async () => ({
  pickPreferredPlanId: (await import('../../api/preferred-plan')).pickPreferredPlanId,
  useClientDetail: () => m.detail,
  usePlan: () => m.plan,
  usePlanDrift: () => m.drift,
  usePlanDiff: (id: string | null) => {
    m.diffFor(id);
    return {
      data: id === null ? undefined : { planId: id, live: null, entries: [] },
      isError: false,
      isFetching: false,
      error: null,
      refetch: vi.fn(),
    };
  },
  useGeneratePlan: () => m.generate,
  useDownloadDietPlanPdf: () => m.pdf,
}));
vi.stubGlobal('document', { addEventListener: m.listen, removeEventListener: vi.fn() });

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
      version: 1,
      title: null,
      status: 'DRAFT',
      targets: { kcal: 2000, proteinG: 150, carbsG: 200, fatG: 70, fiberG: 30 },
      publishedAt: null,
      createdAt: '2026-12-11T09:00:00+05:00',
      checkIn: null,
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

beforeEach(() => {
  resetRuntime();
  m.listen.mockClear();
  m.push.mockClear();
  m.diffFor.mockClear();
  m.detail = q(detail);
  m.plan = q(empty);
  m.drift = q(staleDrift);
  m.generate = { isPending: false, isSuccess: false, error: null, mutate: vi.fn(), reset: vi.fn() };
  m.pdf = { isPending: false, mutate: vi.fn() };
});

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
  it('logs the plan id and the cause, then shows the error line', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    m.plan = q(filled);
    m.drift = q(freshDrift);
    hook().onPdf();
    const cause = new Error('boom');
    const opts = m.pdf.mutate.mock.calls[0]?.[1] as { onError: (e: unknown) => void };
    opts.onError(cause);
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
  it('More opens its sheet; "Edit in the classic editor" closes it and opens the old editor on its own route (O404)', () => {
    hook().more.show();
    expect(hook().more.open).toBe(true);
    hook().more.onClassic();
    expect(m.push).toHaveBeenLastCalledWith('/clients/c1/plan/classic');
    expect(hook().more.open).toBe(false);
  });
  it('prefetches the classic editor when the More sheet draws, and nothing before', () => {
    m.prefetch.mockClear();
    hook();
    expect(m.prefetch).toHaveBeenLastCalledWith(null);
    hook().more.show();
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
