import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useCheckInDone } from './use-check-in-done';

// The web build of the hook (vitest resolves use-check-in-done.ts). It calls no React hook of its
// own, so with Solito and the app's router mocked it runs as a plain function.
const router = { back: vi.fn(), replace: vi.fn(), push: vi.fn() };
let query = '';

vi.mock('solito/navigation', () => ({
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(query),
}));
// The app's router tags the route transition (`app-navigation-wrappers.test.tsx`); here only the targets count.
vi.mock('../shell/use-app-router', () => ({ useAppRouter: () => router }));
vi.mock('../../lib/moved-since-load', () => ({ movedSinceLoad: () => true }));

beforeEach(() => {
  vi.clearAllMocks();
});

describe('useCheckInDone on web', () => {
  it('replaces with Today for Done and for Cancel when from=today', () => {
    query = 'from=today&next=c2,c3';

    const { done, cancel } = useCheckInDone('c1');
    done();
    cancel();

    expect(router.replace.mock.calls).toEqual([['/'], ['/']]);
    expect(router.back).not.toHaveBeenCalled();
  });

  it.each(['', 'from=clients', 'from=//evil.example', 'from=TODAY', 'from=today&from=clients'])(
    'is unchanged from main for "%s": Done replaces with the client page, Cancel goes back',
    (search) => {
      query = search;

      const { done, cancel } = useCheckInDone('c1');
      done();
      expect(router.replace.mock.calls).toEqual([['/clients/c1']]);
      expect(router.back).not.toHaveBeenCalled();

      cancel();
      expect(router.back).toHaveBeenCalledTimes(1);
      expect(router.replace).toHaveBeenCalledTimes(1);
      expect(router.push).not.toHaveBeenCalled();
    },
  );
});
