import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getAppRouteChromePolicy } from './route-chrome-policy';
import { useAppChrome as useWebChrome } from './use-app-chrome';
import { useAppChrome as useNativeChrome } from './use-app-chrome.native';

// The path sources. Native: the platform façade, fed by Expo Router in the coach layout. Web: Next's URL through
// Solito, read by screens under their route's `loading.tsx`; the shell's frame is the route group, not this hook
// (ADR-0028 W4-shell v2).
const source = vi.hoisted(() => ({
  provided: null as string | null,
  url: null as string | null,
}));
vi.mock('@gymos/platform', () => ({ usePathname: () => source.provided }));
vi.mock('solito/navigation', () => ({ usePathname: () => source.url }));

// Plain calls are safe here: the path hooks are mocked as plain functions.
describe('where the shell reads the path', () => {
  beforeEach(() => {
    source.provided = null;
    source.url = null;
  });

  it('reads the façade on native, never Solito (F6 requirement 7)', () => {
    source.provided = '/clients/c1/check-in';
    expect(useNativeChrome()).toEqual(getAppRouteChromePolicy('/clients/c1/check-in'));
  });

  it('fails loudly on native without the coach layout’s provider', () => {
    expect(() => useNativeChrome()).toThrow(/PathnameProvider/);
  });

  it('reads the URL on web', () => {
    source.url = '/clients/c1/progress';
    expect(useWebChrome()).toEqual(getAppRouteChromePolicy('/clients/c1/progress'));
  });
});
