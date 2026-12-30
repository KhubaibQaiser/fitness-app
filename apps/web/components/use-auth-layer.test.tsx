// @vitest-environment jsdom
import { act, startTransition, Suspense, use } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { useAuthLayer } from './use-auth-layer';

const navigation = vi.hoisted(() => ({
  pathname: '/login',
  phase: 'idle',
  router: { push: vi.fn(), replace: vi.fn() },
}));

vi.mock('next/navigation', () => ({
  usePathname: () => navigation.pathname,
  useRouter: () => navigation.router,
}));
vi.mock('@gymos/app/features/handoff/use-handoff', () => ({
  useHandoff: () => ({ phase: navigation.phase }),
}));
vi.mock('@gymos/app/features/shell/session-presence', () => ({
  getSessionPresence: () => false,
}));

const pending = new Promise<never>(() => undefined);

const flush = (work: () => void) =>
  act(async () => {
    work();
    await Promise.resolve();
  });

function AuthRoute({ suspend = false }: { suspend?: boolean }) {
  const { route } = useAuthLayer();
  if (suspend) use(pending);
  return <span>{route}</span>;
}

it('keeps the committed auth route when a suspended navigation is abandoned', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  const root = createRoot(container);
  const draw = (suspend = false) => {
    root.render(
      <Suspense fallback="Waiting">
        <AuthRoute suspend={suspend} />
      </Suspense>,
    );
  };

  try {
    await flush(() => {
      draw();
    });
    expect(container.textContent).toBe('signin');

    navigation.pathname = '/signup';
    await flush(() => {
      startTransition(() => {
        draw(true);
      });
    });
    expect(container.textContent).toBe('signin');

    navigation.pathname = '/';
    navigation.phase = 'flying';
    await flush(() => {
      draw();
    });
    expect(container.textContent).toBe('signin');
  } finally {
    await flush(() => {
      root.unmount();
    });
    vi.unstubAllGlobals();
  }
});
