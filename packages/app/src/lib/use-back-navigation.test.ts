import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useBackOr } from './use-back-navigation';

const router = { back: vi.fn(), replace: vi.fn() };
vi.mock('solito/navigation', () => ({ useRouter: () => router }));

const at = (loaded: string | null, now: string) => {
  vi.spyOn(performance, 'getEntriesByType').mockReturnValue(
    loaded === null ? [] : [{ name: `https://gymos.test${loaded}` } as PerformanceEntry],
  );
  vi.stubGlobal('window', { location: { pathname: now } });
};

beforeEach(() => vi.clearAllMocks());
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('useBackOr on web', () => {
  it.each([
    ['/clients/c1/plan/classic', '/clients/c1/plan/classic'],
    ['/clients/c1/plan/classic?from=mail#top', '/clients/c1/plan/classic'],
    [null, '/clients/c1/plan/classic'],
  ])('goes to the parent screen on a page opened from a link (%s)', (loaded, now) => {
    at(loaded, now);
    useBackOr('/clients/c1/plan')();
    expect(router.replace.mock.calls).toEqual([['/clients/c1/plan']]);
    expect(router.back).not.toHaveBeenCalled();
  });

  it('goes back when the coach came from another screen in the app', () => {
    at('/clients/c1', '/clients/c1/plan/classic');
    useBackOr('/clients/c1/plan')();
    expect(router.back).toHaveBeenCalledOnce();
    expect(router.replace).not.toHaveBeenCalled();
  });
});
