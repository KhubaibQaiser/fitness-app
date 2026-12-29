import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, type PlanSummary, type PlanWithItems } from '@gymos/contracts';
import { commit, render, resetRuntime } from '../../glass-deck/fake-react-test-runtime';
import type { PlanReview } from './plan-deck-review';

type Handlers = { onSuccess: () => void; onError: (cause: unknown) => void };
const m = vi.hoisted(() => ({
  isPending: false,
  saving: false,
  sent: [] as { body: unknown; on: Handlers }[],
}));
vi.mock('react', async () => (await import('../../glass-deck/fake-react-test-runtime')).fakeReact);
vi.mock('../../api', () => ({
  usePublishPlan: () => ({
    get isPending() {
      return m.isPending;
    },
    mutateAsync: (body: unknown) =>
      new Promise<void>((resolve, reject) =>
        m.sent.push({ body, on: { onSuccess: resolve, onError: reject } }),
      ),
  }),
  usePlanSaving: () => m.saving,
}));

const { usePlanDeckPublish } = await import('./use-plan-deck-publish');

const reviewOf = (over: Partial<PlanReview> = {}): PlanReview => ({
  label: 'Review and publish',
  hint: '',
  blocked: null,
  rows: [],
  outside: null,
  publish: 'Publish version 2',
  published: 'Version 2 published. Version 1 replaced.',
  ...over,
});
const planOf = (status = 'DRAFT') =>
  ({
    plan: { id: 'p2', status },
    items: [{ id: 'i1', foodId: 'f1', portionGrams: 33.3, foodName: 'Rice' }],
  }) as unknown as PlanWithItems;
const spies = {
  refused: vi.fn(),
  sending: vi.fn(),
  notify: vi.fn(),
  say: vi.fn(),
  reload: vi.fn(),
  landed: vi.fn(),
};
let review: PlanReview | null = reviewOf();
let plan = planOf();
let planId = 'p2';
let checking = false;
let listed = 'DRAFT';
let reading = false;
let stale = false;
const hook = () => {
  const model = render(() =>
    usePlanDeckPublish({
      clientId: 'c1',
      planId,
      plan,
      review,
      checking,
      stale,
      unsaved: 0,
      unsure: 0,
      plans: [{ id: 'p2', status: listed }] as unknown as PlanSummary[],
      reading,
      ...spies,
    }),
  );
  commit();
  return model;
};
const shown = [{ id: 'i1', foodId: 'f1', portionGrams: 33.3 }];
const settled = () => new Promise((resolve) => setTimeout(resolve, 0));
const last = () => {
  const call = m.sent.at(-1);
  if (call === undefined) throw new Error('nothing sent');
  return call;
};

beforeEach(() => {
  resetRuntime();
  m.sent.length = 0;
  m.isPending = false;
  m.saving = false;
  review = reviewOf();
  plan = planOf();
  planId = 'p2';
  checking = false;
  listed = 'DRAFT';
  reading = false;
  stale = false;
  for (const spy of Object.values(spies)) spy.mockClear();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('publishing (5.9, 7.7)', () => {
  it('sends nothing until every shown box is ticked, and says so', () => {
    review = reviewOf({ outside: 'Publish with 1 option outside the range' });
    hook().show();
    hook().tickReviewed(true);
    hook().act();
    expect(m.sent).toHaveLength(0);
    expect(spies.say).toHaveBeenCalledWith('Tick the boxes to publish.');
    hook().tickOutside(true);
    hook().act();
    expect(last().body).toEqual({ planId: 'p2', reviewed: true, acknowledgeDrift: true, shown });
  });
  it('acknowledges options outside the range only when the coach was shown them', () => {
    hook().show();
    hook().tickReviewed(true);
    hook().act();
    expect(last().body).toEqual({ planId: 'p2', reviewed: true, shown });
  });
  it('closes and lands only on the server’s success', async () => {
    hook().show();
    hook().tickReviewed(true);
    hook().act();
    expect(hook().open).toBe(true);
    expect(spies.landed).not.toHaveBeenCalled();
    last().on.onSuccess();
    await settled();
    expect(hook().open).toBe(false);
    expect(spies.landed).toHaveBeenCalledOnce();
    expect(spies.say).toHaveBeenCalledWith('Version 2 published. Version 1 replaced.');
  });
  it('a tick covers the plan it was given for: a change to the plan clears it', () => {
    hook().show();
    hook().tickReviewed(true);
    expect(hook().ready).toBe(true);
    plan = planOf();
    expect(hook().ready).toBe(false);
  });
  it('waits for the last save and its range check', () => {
    hook().show();
    hook().tickReviewed(true);
    m.saving = true;
    hook().act();
    m.saving = false;
    checking = true;
    hook().act();
    expect(m.sent).toHaveLength(0);
    expect(hook().waiting).toBe(true);
  });
  it('never publishes a plan with an allergen', () => {
    review = reviewOf({ blocked: '1 option contains peanut.' });
    hook().show();
    hook().tickReviewed(true);
    hook().act();
    expect(m.sent).toHaveLength(0);
  });
  it.each([
    ['checks', 422, 'ALLERGEN_CONFLICT'],
    ['foods', 409, 'PLAN_CHANGED'],
  ])(
    '%s that changed on the server: says so, reads them again and asks for the ticks again',
    async (_, status, code) => {
      hook().show();
      hook().tickReviewed(true);
      hook().act();
      last().on.onError(new ApiError(status, code, 'x'));
      await settled();
      expect(hook()).toMatchObject({
        open: true,
        ready: false,
        failure: {
          words: 'Not published: the plan or its checks have changed. Look at it again.',
          isUnsure: false,
        },
      });
      expect(spies.reload).toHaveBeenCalledOnce();
    },
  );
  it('a plan published somewhere else is loaded again and the sheet closes', async () => {
    hook().show();
    hook().tickReviewed(true);
    hook().act();
    last().on.onError(new ApiError(422, 'PLAN_NOT_PUBLISHABLE', 'x'));
    await settled();
    expect(hook().open).toBe(false);
    expect(spies.reload).toHaveBeenCalledOnce();
    expect(spies.notify).toHaveBeenLastCalledWith(
      'This plan was changed somewhere else, so it was loaded again.',
    );
  });
  it('never publishes a draft that took over the page while the sheet was open', () => {
    hook().show();
    planId = 'p3';
    hook().tickReviewed(true);
    hook().act();
    expect(m.sent).toHaveLength(0);
    expect(hook().open).toBe(false);
    expect(spies.notify).toHaveBeenLastCalledWith(expect.stringContaining('somewhere else'));
  });
  it.each([
    [new ApiError(422, 'FOOD_RULE_CONFLICT', 'x'), 1],
    [new ApiError(422, 'PLAN_NOT_PUBLISHABLE', 'x'), 1],
    [new ApiError(500, 'INTERNAL', 'x'), 0],
    [new ApiError(409, 'ALREADY_SAVED', 'x'), 0],
    [new TypeError('Failed to fetch'), 0],
  ])('tells the page of a refusal, not of an unclear answer: %s (O580)', async (cause, times) => {
    hook().show();
    hook().tickReviewed(true);
    hook().act();
    last().on.onError(cause);
    await settled();
    expect(spies.refused).toHaveBeenCalledTimes(times);
    if (times === 1) expect(spies.refused).toHaveBeenCalledWith('p2');
  });
  it('two presses before the page draws again send one publish', () => {
    hook().show();
    hook().tickReviewed(true);
    const drawn = hook();
    drawn.act();
    drawn.act();
    expect(m.sent).toHaveLength(1);
  });
  it('a refusal lets the coach press again', async () => {
    hook().show();
    hook().tickReviewed(true);
    hook().act();
    last().on.onError(new ApiError(429, 'RATE_LIMITED', 'x'));
    await settled();
    hook().act();
    expect(m.sent).toHaveLength(2);
  });
  it('a lost answer that did publish says so and lands, and the sheet stays shut for the next draft', async () => {
    hook().show();
    hook().tickReviewed(true);
    hook().act();
    reading = true;
    last().on.onError(new TypeError('Failed to fetch'));
    await settled();
    expect(hook()).toMatchObject({
      open: true,
      failure: { words: 'The connection dropped. Try again.', isUnsure: true },
    });
    plan = planOf('PUBLISHED');
    listed = 'PUBLISHED';
    review = null;
    hook();
    expect(spies.say).toHaveBeenLastCalledWith('Version 2 published. Version 1 replaced.');
    expect(spies.landed).toHaveBeenCalledOnce();
    expect(spies.notify).not.toHaveBeenCalledWith(expect.stringContaining('somewhere else'));
    reading = false;
    review = reviewOf();
    planId = 'p3';
    expect(hook()).toMatchObject({ open: false, failure: null });
  });
  it('a lost answer that did publish is said also when the coach closed the sheet (Review K, 646-3)', async () => {
    hook().show();
    hook().tickReviewed(true);
    hook().act();
    last().on.onError(new TypeError('Failed to fetch'));
    await settled();
    hook().close();
    hook();
    plan = planOf('PUBLISHED');
    listed = 'PUBLISHED';
    review = null;
    hook();
    expect(spies.say).toHaveBeenLastCalledWith('Version 2 published. Version 1 replaced.');
    expect(spies.landed).toHaveBeenCalledOnce();
  });
  it('sends nothing while the plan could not be read again (Review K, 646-2)', () => {
    hook().show();
    hook().tickReviewed(true);
    stale = true;
    hook().act();
    expect(m.sent).toHaveLength(0);
    expect(hook()).toMatchObject({ open: true, ready: false, waiting: false });
  });
  it('a lost answer that did not publish keeps the sheet and its words', async () => {
    hook().show();
    hook().tickReviewed(true);
    hook().act();
    last().on.onError(new TypeError('Failed to fetch'));
    await settled();
    hook();
    expect(hook()).toMatchObject({
      open: true,
      failure: { words: 'The connection dropped. Try again.', isUnsure: true },
    });
    expect(spies.landed).not.toHaveBeenCalled();
  });
  it('published in another tab while the sheet was open: it closes and says why', () => {
    hook().show();
    reading = true;
    review = null;
    plan = planOf('PUBLISHED');
    hook();
    expect(spies.notify).toHaveBeenLastCalledWith('');
    reading = false;
    hook();
    expect(hook().open).toBe(false);
    expect(spies.notify).toHaveBeenLastCalledWith(
      'This plan was changed somewhere else, so it was loaded again.',
    );
  });
  it('can’t be closed or sent twice while it runs', () => {
    hook().show();
    hook().tickReviewed(true);
    hook().act();
    m.isPending = true;
    hook().act();
    hook().close();
    expect(m.sent).toHaveLength(1);
    expect(hook().open).toBe(true);
  });
  it('a food rule that takes Publish away is said, and "Keep editing" has the focus (685-1)', () => {
    const focus = vi.fn();
    const seen = () => {
      const model = hook();
      Object.assign(model.keep, { current: { focus } });
      return model;
    };
    seen().show();
    seen();
    review = reviewOf({ blocked: '1 option breaks a food rule.' });
    seen();
    seen();
    expect(spies.say).toHaveBeenCalledExactlyOnceWith('1 option breaks a food rule.');
    expect(focus).toHaveBeenCalledExactlyOnceWith({ preventScroll: true });
  });
  it('a sheet that opens on a blocked plan keeps its own first focus and says nothing twice', () => {
    review = reviewOf({ blocked: '1 option contains peanut.' });
    hook().show();
    hook();
    hook();
    expect(spies.say).not.toHaveBeenCalled();
  });
});
