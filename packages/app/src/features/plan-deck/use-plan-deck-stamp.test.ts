import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { commit, render, resetRuntime, unmount } from '../../glass-deck/fake-react-test-runtime';

vi.mock('react', async () => (await import('../../glass-deck/fake-react-test-runtime')).fakeReact);
const { PLAN_STAMP_MS, usePlanDeckStamp } = await import('./use-plan-deck-stamp');

const placed = vi.fn();
let refetching = false;
const hook = () => {
  const s = render(() => usePlanDeckStamp<{ page: string }>({ refetching, placed }));
  commit();
  return s;
};
beforeEach(() => {
  resetRuntime();
  vi.useFakeTimers();
  placed.mockClear();
  refetching = false;
});
afterEach(() => {
  unmount();
  vi.useRealTimers();
});

it('holds the published page under the stamp for 1,100 ms, then places the live one', () => {
  const page = { page: 'draft' };
  hook().hold(page);
  expect(hook().page).toBe(page);
  vi.advanceTimersByTime(PLAN_STAMP_MS - 1);
  expect(hook().page).toBe(page);
  vi.advanceTimersByTime(1);
  hook();
  expect(hook().page).toBeNull();
  expect(placed).toHaveBeenCalledOnce();
});
it('stays until the live plan has been read, so the draft never shows again', () => {
  hook().hold({ page: 'draft' });
  hook();
  refetching = true;
  vi.advanceTimersByTime(PLAN_STAMP_MS);
  hook();
  expect(hook().page).not.toBeNull();
  refetching = false;
  hook();
  expect(hook().page).toBeNull();
});
it('leaving the page ends it, so it never plays again on the way back', () => {
  hook().hold({ page: 'draft' });
  hook().drop();
  expect(hook().page).toBeNull();
  vi.advanceTimersByTime(PLAN_STAMP_MS);
  hook();
  expect(placed).not.toHaveBeenCalled();
});
