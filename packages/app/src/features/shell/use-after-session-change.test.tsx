import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useAfterSessionChange } from './use-after-session-change';

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock('@gymos/platform', () => ({ isWeb: true }));
vi.mock('./use-app-router', () => ({ useAppRouter: () => ({ replace }) }));

const afterSessionChange = () => {
  const load = vi.fn();
  vi.stubGlobal('window', { location: { pathname: '/account', search: '', replace: load } });
  let go: ReturnType<typeof useAfterSessionChange> = () => undefined;
  const Probe = () => {
    go = useAfterSessionChange();
    return null;
  };
  renderToStaticMarkup(<Probe />);
  return { go, load };
};

afterEach(() => {
  replace.mockClear();
  vi.unstubAllGlobals();
});

describe('where web goes after the session changes', () => {
  it('sign-out ends with a full page load', () => {
    const { go, load } = afterSessionChange();
    go('/login');
    expect(load).toHaveBeenCalledWith('/login');
    expect(replace).not.toHaveBeenCalled();
  });

  it('carries its notice across the load', () => {
    const { go, load } = afterSessionChange();
    go('/login', 'session-ended');
    expect(load).toHaveBeenCalledWith('/login?notice=session-ended');
  });

  it('sign-in stays in the app', () => {
    const { go, load } = afterSessionChange();
    go('/');
    expect(replace).toHaveBeenCalledWith('/');
    expect(load).not.toHaveBeenCalled();
  });
});
