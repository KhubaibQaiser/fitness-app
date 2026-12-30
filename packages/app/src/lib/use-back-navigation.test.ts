import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useBackOr } from './use-back-navigation';

const router = { back: vi.fn(), replace: vi.fn() };
vi.mock('solito/navigation', () => ({ useRouter: () => router }));

const navigationEntry = (pathname: string): PerformanceEntry => {
  const entry = {
    name: `https://gymos.test${pathname}`,
    entryType: 'navigation',
    duration: 0,
    startTime: 0,
  };
  return { ...entry, toJSON: () => entry };
};

const at = (loaded: string | null, now: string) => {
  vi.spyOn(performance, 'getEntriesByType').mockReturnValue(
    loaded === null ? [] : [navigationEntry(loaded)],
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
    ['/clients/c1/dietary', '/clients/c1/dietary'],
    ['/clients/c1/dietary?from=mail#top', '/clients/c1/dietary'],
    [null, '/clients/c1/dietary'],
  ])('goes to the parent screen on a page opened from a link (%s)', (loaded, now) => {
    at(loaded, now);
    useBackOr('/clients/c1/plan')();
    expect(router.replace.mock.calls).toEqual([['/clients/c1/plan']]);
    expect(router.back).not.toHaveBeenCalled();
  });

  it('goes back when the coach came from another screen in the app', () => {
    at('/clients/c1', '/clients/c1/dietary');
    useBackOr('/clients/c1/plan')();
    expect(router.back).toHaveBeenCalledOnce();
    expect(router.replace).not.toHaveBeenCalled();
  });
});
