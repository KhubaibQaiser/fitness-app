import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { reportWebError } from '../lib/posthog-web/posthog-web';

const seen = vi.hoisted(() => ({ boundary: vi.fn(), auth: vi.fn() }));
vi.mock('../lib/posthog-web/posthog-web', () => ({ reportWebError: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ prefetch: vi.fn() }) }));
vi.mock('../app/(coach)/dock-prefetch', () => ({ DockPrefetch: () => null }));
vi.mock('@gymos/app/features/shell/app-shell', () => ({ AppShell: () => null }));
vi.mock('@gymos/ui', () => ({
  AppErrorBoundary: (props: unknown) => {
    seen.boundary(props);
    return null;
  },
}));
vi.mock('@gymos/app/features/auth/auth-screen', () => ({
  AuthScreen: (props: unknown) => {
    seen.auth(props);
    return null;
  },
}));
vi.mock('./use-auth-layer', () => ({
  useAuthLayer: () => ({ route: 'signin', landmark: 'main', onRoute: vi.fn() }),
}));

const { CoachShell } = await import('../app/(coach)/coach-shell');
const { AuthLayerScreen } = await import('./auth-layer-screen');

describe("the web app's two error boundaries", () => {
  it('report through reportWebError', () => {
    renderToStaticMarkup(
      <>
        <CoachShell>x</CoachShell>
        <AuthLayerScreen />
      </>,
    );
    expect(seen.boundary).toHaveBeenCalledWith(
      expect.objectContaining({ onError: reportWebError }),
    );
    expect(seen.auth).toHaveBeenCalledWith(expect.objectContaining({ onError: reportWebError }));
  });
});
