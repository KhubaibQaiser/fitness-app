import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, type PlanWithItems } from '@gymos/contracts';
import { render, resetRuntime } from '../../glass-deck/fake-react-test-runtime';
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
    mutate: (body: unknown, on: Handlers) => m.sent.push({ body, on }),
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
const planOf = () => ({ items: [] }) as unknown as PlanWithItems;
const spies = { notify: vi.fn(), say: vi.fn(), reload: vi.fn(), landed: vi.fn() };
let review: PlanReview | null = reviewOf();
let plan = planOf();
let planId = 'p2';
let checking = false;
const hook = () =>
  render(() =>
    usePlanDeckPublish({
      clientId: 'c1',
      planId,
      plan,
      review,
      checking,
      unsaved: 0,
      ...spies,
    }),
  );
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
    expect(last().body).toEqual({ planId: 'p2', reviewed: true, acknowledgeDrift: true });
  });
  it('acknowledges options outside the range only when the coach was shown them', () => {
    hook().show();
    hook().tickReviewed(true);
    hook().act();
    expect(last().body).toEqual({ planId: 'p2', reviewed: true });
  });
  it('closes and lands only on the server’s success', () => {
    hook().show();
    hook().tickReviewed(true);
    hook().act();
    expect(hook().open).toBe(true);
    expect(spies.landed).not.toHaveBeenCalled();
    last().on.onSuccess();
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
  it('checks that changed on the server: says so, reads them again and asks for the ticks again', () => {
    hook().show();
    hook().tickReviewed(true);
    hook().act();
    last().on.onError(new ApiError(422, 'ALLERGEN_CONFLICT', 'x'));
    expect(hook()).toMatchObject({
      open: true,
      ready: false,
      error: 'Not published: the plan or its checks have changed. Look at it again.',
    });
    expect(spies.reload).toHaveBeenCalledOnce();
  });
  it('a plan published somewhere else is loaded again and the sheet closes', () => {
    hook().show();
    hook().tickReviewed(true);
    hook().act();
    last().on.onError(new ApiError(422, 'PLAN_NOT_PUBLISHABLE', 'x'));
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
});
