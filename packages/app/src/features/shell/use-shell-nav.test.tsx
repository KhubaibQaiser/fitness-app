import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { releaseGdDockHold, setGdDockHold } from '../../glass-deck/gd-dock/gd-dock-hold';
import { useShellNav } from './use-shell-nav';

const { push, replace, run } = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  run: (action: () => void) => action(),
}));
vi.mock('react', async (actual) => ({
  ...(await actual<object>()),
  useOptimistic: (value: unknown) => [value, () => undefined],
  useTransition: () => [false, run],
}));
vi.mock('./use-app-router', () => ({ useAppRouter: () => ({ push, replace }) }));
vi.mock('./shell-dock-active', () => ({ shellDockActive: () => '/clients' }));
vi.mock('./use-web-pathname', () => ({ useWebPathname: () => '/clients/new' }));

const pressTools = () => {
  let nav: ReturnType<typeof useShellNav> | undefined;
  const Probe = () => {
    nav = useShellNav();
    return null;
  };
  renderToStaticMarkup(<Probe />);
  nav?.go('/tools');
};

afterEach(() => {
  releaseGdDockHold();
  push.mockClear();
  replace.mockClear();
});

describe('a dock or sidebar press', () => {
  it('adds an entry when no screen holds it', () => {
    pressTools();
    expect(push).toHaveBeenCalledWith('/tools');
    expect(replace).not.toHaveBeenCalled();
  });

  it('waits for a screen that holds it, then replaces its entry when asked to', () => {
    const held: ((how?: 'replace') => void)[] = [];
    setGdDockHold({
      away: true,
      guard: (go) => {
        held.push(go);
        return true;
      },
    });
    pressTools();
    expect(push).not.toHaveBeenCalled();
    held[0]?.('replace');
    expect(replace).toHaveBeenCalledWith('/tools');
    expect(push).not.toHaveBeenCalled();
    held[0]?.();
    expect(push).toHaveBeenCalledWith('/tools');
  });
});
