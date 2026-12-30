import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearLoginNotice, loadLogin, loginHref, readLoginNotice } from './login-notice';

vi.mock('@gymos/platform', () => ({ isWeb: true }));

const at = (pathname: string, search = '') => {
  const replace = vi.fn();
  vi.stubGlobal('window', { location: { pathname, search, replace } });
  return replace;
};

afterEach(() => vi.unstubAllGlobals());

describe('the notice carried to sign in', () => {
  it.each(['session-ended', 'sign-out-unconfirmed'] as const)(
    'a page load to sign in carries "%s", and that page reads it',
    (notice) => {
      const replace = at('/account');
      loadLogin(notice);
      expect(replace).toHaveBeenCalledWith(`/login?notice=${notice}`);
      const [pathname = '', search = ''] = loginHref(notice).split('?');
      at(pathname, `?${search}`);
      expect(readLoginNotice()).toBe(notice);
    },
  );

  it('a page load with nothing to say goes to the plain address', () => {
    const replace = at('/account');
    loadLogin();
    expect(replace).toHaveBeenCalledWith('/login');
  });

  it.each([
    ['/login', ''],
    ['/login', '?notice=hello'],
    ['/login', '?notice=session-ended&notice=session-ended'],
    ['/clients', '?notice=session-ended'],
  ])('reads nothing from %s%s', (pathname, search) => {
    at(pathname, search);
    expect(readLoginNotice()).toBeNull();
  });

  it('clears the notice by replacing the current address without a navigation', () => {
    const replaceState = vi.fn();
    vi.stubGlobal('window', { history: { replaceState } });
    clearLoginNotice();
    expect(replaceState).toHaveBeenCalledExactlyOnceWith(null, '', '/login');
  });

  it('reads nothing where there is no window, as in the static page', () => {
    expect(readLoginNotice()).toBeNull();
  });
});
