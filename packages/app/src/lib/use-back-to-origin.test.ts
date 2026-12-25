import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useBackToOrigin } from './use-back-to-origin';

// The web build of the hook (vitest resolves use-back-to-origin.ts). It calls no React hook of its
// own, so with Solito mocked it runs as a plain function.
const router = { back: vi.fn(), replace: vi.fn(), push: vi.fn() };
let query = '';

vi.mock('solito/navigation', () => ({
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(query),
}));
vi.mock('./moved-since-load', () => ({ movedSinceLoad: () => true }));

beforeEach(() => {
  vi.clearAllMocks();
});

describe('useBackToOrigin on web (ruling O169 is for native)', () => {
  it.each(['', 'from=today', 'from=clients', 'from=//evil.example'])(
    'is the browser\'s back for "%s", and navigates nowhere',
    (search) => {
      query = search;

      useBackToOrigin('/clients/c1')();

      expect(router.back).toHaveBeenCalledTimes(1);
      expect(router.replace).not.toHaveBeenCalled();
      expect(router.push).not.toHaveBeenCalled();
    },
  );
});
