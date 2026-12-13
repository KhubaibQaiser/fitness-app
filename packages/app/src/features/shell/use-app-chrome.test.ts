import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getAppRouteChromePolicy } from './route-chrome-policy';
import { useAppChrome as useWebChrome } from './use-app-chrome';
import { useAppChrome as useNativeChrome } from './use-app-chrome.native';

// The path sources. Native: the platform façade, fed by Expo Router in the coach layout. Web: the route pattern the
// `@chrome` slot names (ADR-0028 W4-shell), never the URL, which Next can't read while it builds a static shell.
const source = vi.hoisted(() => ({
  provided: null as string | null,
  pattern: null as string | null,
}));
vi.mock('@gymos/platform', () => ({ usePathname: () => source.provided }));
vi.mock('./shell-pattern', () => ({ useShellPattern: () => source.pattern }));
vi.mock('solito/navigation', () => ({
  usePathname: () => {
    throw new Error('the web shell must not read the URL for its structure');
  },
}));

// Plain calls are safe here: the path hooks are mocked as plain functions.
describe('where the shell reads the path', () => {
  beforeEach(() => {
    source.provided = null;
    source.pattern = null;
  });

  it('reads the façade on native, never Solito (F6 requirement 7)', () => {
    source.provided = '/clients/c1/check-in';
    expect(useNativeChrome()).toEqual(getAppRouteChromePolicy('/clients/c1/check-in'));
  });

  it('fails loudly on native without the coach layout’s provider', () => {
    expect(() => useNativeChrome()).toThrow(/PathnameProvider/);
  });

  it('reads the @chrome slot’s pattern on web, never the URL', () => {
    source.pattern = '/clients/[clientId]/journey';
    expect(useWebChrome()).toEqual(getAppRouteChromePolicy('/clients/[clientId]/journey'));
  });

  it('fails loudly on web when no slot named a pattern (the slot did not render first)', () => {
    expect(() => useWebChrome()).toThrow(/@chrome slot/);
  });
});
