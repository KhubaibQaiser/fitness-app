import { onlineManager } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Mock } from 'vitest';
import { ApiError } from '@gymos/contracts';
import type { PlanDrift, PlanWithItems } from '@gymos/contracts';
import { commit, render, resetRuntime } from '../../glass-deck/fake-react-test-runtime';

type Ask = {
  isPending: boolean;
  isSuccess: boolean;
  error: Error | null;
  data: unknown;
  mutate: Mock;
  reset: Mock;
};
const m = vi.hoisted((): { ask: Ask } => ({
  ask: {
    isPending: false,
    isSuccess: false,
    error: null,
    data: undefined,
    mutate: vi.fn(),
    reset: vi.fn(),
  },
}));
vi.mock('react', async () => (await import('../../glass-deck/fake-react-test-runtime')).fakeReact);
vi.mock('../../api', () => ({ useStartNewDraft: () => m.ask }));

const { usePlanDeckNewDraft } = await import('./use-plan-deck-new-draft');

const say = vi.fn();
const moved = vi.fn();
const started = vi.fn();
const planOf = (id: string, items: unknown[] = []) =>
  ({ plan: { id, version: 4 }, items }) as unknown as PlanWithItems;
const drift = {
  planId: 'p4',
  allergens: { conflicts: [{ mealIndex: 1, day: 1 }] },
  ruleConflicts: [{ mealIndex: 1, day: 1 }],
} as unknown as PlanDrift;
let shown = planOf('p3');
const show = () => {
  const model = render(() =>
    usePlanDeckNewDraft({
      clientId: 'c1',
      failedSave: undefined,
      refetching: false,
      plan: shown,
      drift,
      say,
      moved,
      started,
      ended: vi.fn(),
    }),
  );
  commit();
  return model;
};
const settle = () => {
  show();
  return show();
};

beforeEach(() => {
  resetRuntime();
  vi.clearAllMocks();
  Object.assign(m.ask, { isPending: false, isSuccess: false, error: null, data: undefined });
  m.ask.reset.mockImplementation(() => {
    Object.assign(m.ask, { isSuccess: false, error: null, data: undefined });
  });
  shown = planOf('p3');
});

describe('Start a new draft', () => {
  it('asks once, and says which version the draft came from', () => {
    show().start('p3', 3);
    expect(m.ask.mutate).toHaveBeenCalledExactlyOnceWith({ planId: 'p3', reason: undefined });
    const items: unknown[] = [];
    shown = planOf('p4', items);
    Object.assign(m.ask, {
      isSuccess: true,
      data: { ...planOf('p4'), notResized: [{ mealIndex: 2, option: 1 }] },
    });
    expect(settle().line).toEqual({
      warn: true,
      text: '1 option could not be refitted and is marked out of range. 1 option holds a food this client may no longer eat.',
    });
    expect(say).toHaveBeenCalledExactlyOnceWith(
      'Draft version 4 started from version 3. 1 option could not be refitted and is marked out of range. 1 option holds a food this client may no longer eat.',
    );
    expect(started).toHaveBeenCalledOnce();
    shown = planOf('p4', ['changed']);
    expect(settle().line).toBeNull();
  });
  it('does not send a second time while the first is out', () => {
    m.ask.isPending = true;
    show().start('p3', 3);
    expect(m.ask.mutate).not.toHaveBeenCalled();
  });
  it('a draft that already exists is named once it is open', () => {
    show().start('p3', 3);
    m.ask.error = new ApiError(409, 'DRAFT_EXISTS', 'A draft already exists', 'planId=p4');
    shown = planOf('p4');
    expect(settle().line).toEqual({
      warn: false,
      text: 'This client already has a draft, so it was opened. No new draft was made.',
    });
    expect(say).toHaveBeenCalledExactlyOnceWith(
      'This client already has a draft, so it was opened. No new draft was made.',
    );
  });
  it('a failure keeps its line, and Try again sends the same request', () => {
    show().start('p3', 3);
    m.ask.error = new TypeError('Failed to fetch');
    const { failure } = settle();
    expect(failure?.text).toBe('The draft may not have been made: no answer came back.');
    failure?.onRetry?.();
    expect(m.ask.mutate).toHaveBeenLastCalledWith({ planId: 'p3', reason: undefined });
    expect(m.ask.mutate).toHaveBeenCalledTimes(2);
  });
  it('a request sent offline was surely not made, and keeping the live plan clears it', () => {
    onlineManager.setOnline(false);
    show().start('p3', 3);
    m.ask.error = new TypeError('Failed to fetch');
    const failed = settle();
    expect(failed.failure?.text).toBe("The draft wasn't made: couldn't reach the server.");
    failed.keep();
    expect(settle().failure).toBeNull();
    onlineManager.setOnline(true);
  });
  it('the medical reason goes with the second request', () => {
    show().start('p3', 3);
    m.ask.error = new ApiError(403, 'BLOCKED_REQUIRES_OVERRIDE', 'Blocked', 'pregnant');
    const asked = settle();
    expect(asked.gate).not.toBeNull();
    asked.act('Cleared by a physician');
    expect(m.ask.mutate).toHaveBeenLastCalledWith({
      planId: 'p3',
      reason: 'Cleared by a physician',
    });
  });
  it('a plan that moved on is said and read again', () => {
    show().start('p3', 3);
    m.ask.error = new ApiError(409, 'PLAN_NOT_LIVE', 'This version is not live');
    expect(settle().line).toBeNull();
    expect(moved).toHaveBeenCalledOnce();
  });
});
