import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { commit, render, resetRuntime, unmount } from '../../glass-deck/fake-react-test-runtime';
import { DETAIL_SWAP_MS, useDetailSwap } from './use-detail-swap';

vi.mock('react', async () => (await import('../../glass-deck/fake-react-test-runtime')).fakeReact);

const a = { id: 'a' };
const b = { id: 'b' };
const at = (client: typeof a) => {
  render(() => useDetailSwap(client, false));
  commit();
  const swap = render(() => useDetailSwap(client, false));
  commit();
  return swap;
};

beforeEach(() => {
  resetRuntime();
  vi.useFakeTimers();
});
afterEach(() => {
  unmount();
  vi.useRealTimers();
});

it('shows the client again when the top card comes back inside the swap', () => {
  at(a);
  expect(at(b).fading).toBe(true);
  vi.advanceTimersByTime(DETAIL_SWAP_MS - 1);
  at(a);
  vi.advanceTimersByTime(DETAIL_SWAP_MS);
  expect(at(a)).toEqual({ shown: a, fading: false });
});
