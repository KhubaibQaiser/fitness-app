// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type * as BreadcrumbsModule from '../../../packages/app/src/features/shell/shell-frame/components/shell-breadcrumbs';
import type * as RouterModule from '../../../packages/app/src/features/shell/use-app-router';

/**
 * The route transition runs once per navigation and never replays: only a navigation carries a type, so a later
 * update inside `#main` (no type) maps to `none` (`shell-route-transition.test.tsx`). This pins the types the
 * navigation sources hand Next: a peer move, a deeper route and a shallower one, links and presses alike.
 */

const push = vi.hoisted(() => vi.fn());
vi.mock('solito/navigation', () => ({
  useRouter: () => ({ push, replace: vi.fn(), back: vi.fn() }),
  usePathname: () => {
    throw new Error('a navigation source must not read the URL while drawing');
  },
}));
type Linked = { href: string; onNavigate: (e: { preventDefault: () => void }) => void };
const linked = vi.hoisted(() => [] as Linked[]);
vi.mock('solito/link', () => ({
  Link: ({ children, ...rest }: Linked & { children: ReactNode }) => {
    linked.push({ href: rest.href, onNavigate: rest.onNavigate });
    return children;
  },
}));
vi.mock('@gymos/ui', () => ({
  XStack: ({ children }: { children?: ReactNode }) => children,
  Text: ({ children }: { children?: ReactNode }) => children,
  GlassLink: ({ children }: { children?: ReactNode }) => children,
}));
vi.mock('../../../packages/app/src/features/shell/client-name', () => ({
  ClientName: () => 'Ana',
}));

let crumbs: typeof BreadcrumbsModule;
let router: typeof RouterModule;
beforeAll(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  crumbs =
    await import('../../../packages/app/src/features/shell/shell-frame/components/shell-breadcrumbs');
  router = await import('../../../packages/app/src/features/shell/use-app-router');
});

let root: Root | undefined;
afterAll(() => vi.unstubAllGlobals());
afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  linked.length = 0;
  push.mockClear();
  window.history.replaceState(null, '', '/');
});
const draw = (node: ReactNode) => {
  root = createRoot(document.createElement('div'));
  act(() => root?.render(node));
};

describe('the navigation sources tag the route transition', () => {
  it.each([
    ['/', '/clients', 'nav-peer'],
    ['/clients', '/clients/abc', 'nav-forward'],
    ['/clients/abc', '/clients', 'nav-back'],
    ['/clients/c1/plan', '/clients/c2/plan', 'nav-peer'],
  ] as const)('a press from %s to %s pushes %s', (from, to, type) => {
    window.history.replaceState(null, '', from);
    let go: ((href: string) => void) | undefined;
    const Probe = () => {
      go = router.useAppRouter().push;
      return null;
    };
    draw(<Probe />);
    act(() => go?.(to));
    expect(push).toHaveBeenCalledWith(to, { transitionTypes: [type] });
  });

  it('a breadcrumb back to the client runs nav-back, as a press there does', () => {
    window.history.replaceState(null, '', '/clients/abc/plan');
    draw(
      <crumbs.ShellBreadcrumbs
        clientId="abc"
        crumbs={[
          { href: '/clients', label: 'Clients' },
          { href: '/clients/abc', label: null },
          { href: '/clients/abc/plan', label: 'Plan' },
        ]}
      />,
    );
    expect(linked.map((l) => l.href)).toEqual(['/clients', '/clients/abc']);
    for (const l of linked) l.onNavigate({ preventDefault: () => undefined });
    expect(push.mock.calls).toEqual([
      ['/clients', { transitionTypes: ['nav-back'] }],
      ['/clients/abc', { transitionTypes: ['nav-back'] }],
    ]);
  });
});
