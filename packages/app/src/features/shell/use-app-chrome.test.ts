import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getAppRouteChromePolicy } from './route-chrome-policy';
import { useAppChrome as useWebChrome } from './use-app-chrome';
import { useAppChrome as useNativeChrome } from './use-app-chrome.native';

// The two path sources. Native: the platform façade, fed by Expo Router in the coach layout. Web: Next's
// pathname through Solito.
const source = vi.hoisted(() => ({
  provided: null as string | null,
  solito: undefined as string | undefined,
}));
vi.mock('@gymos/platform', () => ({ usePathname: () => source.provided }));
vi.mock('solito/navigation', () => ({ usePathname: () => source.solito }));

// Plain calls are safe here: both path hooks are mocked as plain functions.
describe('where the shell reads the path', () => {
  beforeEach(() => {
    source.provided = null;
    source.solito = '/solito-must-not-be-read';
  });

  it('reads the façade on native, never Solito (F6 requirement 7)', () => {
    source.provided = '/clients/c1/check-in';
    expect(useNativeChrome()).toEqual(getAppRouteChromePolicy('/clients/c1/check-in'));
  });

  it('fails loudly on native without the coach layout’s provider', () => {
    expect(() => useNativeChrome()).toThrow(/PathnameProvider/);
  });

  it('reads Next’s pathname through Solito on web', () => {
    source.solito = '/tools/meals';
    expect(useWebChrome()).toEqual(getAppRouteChromePolicy('/tools/meals'));
    source.solito = undefined;
    expect(useWebChrome().pathname).toBe('/');
  });
});
