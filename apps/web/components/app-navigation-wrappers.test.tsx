// @vitest-environment jsdom
import assert from 'node:assert/strict';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type * as AppLinkModule from '../../../packages/app/src/features/shell/app-link/app-link';
import type * as PrefetchModule from '../../../packages/app/src/features/shell/router-prefetch-context';
import type * as RouterModule from '../../../packages/app/src/features/shell/use-app-router';
import type * as RoutePrefetchModule from '../../../packages/app/src/features/shell/use-route-prefetch';

/** The two navigation wrappers (ADR-0028, O362): each hands Next the route transition's type. */

const next = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }));
// Neither wrapper may read the URL while drawing (Next `use-pathname.md`, "Cache Components"), so this throws.
vi.mock('solito/navigation', () => ({
  useRouter: () => next,
  usePathname: () => {
    throw new Error('a navigation wrapper read the URL while drawing');
  },
}));
type LinkProps = Record<string, unknown> & {
  onNavigate?: (event: { preventDefault: () => void }) => void;
};
const linked = vi.hoisted((): LinkProps[] => []);
vi.mock('solito/link', () => ({
  Link: ({ children, ...rest }: LinkProps & { children: ReactNode }) => {
    linked.push(rest);
    return children;
  },
}));

let link: typeof AppLinkModule;
let router: typeof RouterModule;
let prefetchContext: typeof PrefetchModule;
let routePrefetch: typeof RoutePrefetchModule;
beforeAll(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  routePrefetch = await import('../../../packages/app/src/features/shell/use-route-prefetch');
  link = await import('../../../packages/app/src/features/shell/app-link/app-link');
  router = await import('../../../packages/app/src/features/shell/use-app-router');
  prefetchContext =
    await import('../../../packages/app/src/features/shell/router-prefetch-context');
});

afterAll(() => vi.unstubAllGlobals());

let root: Root | undefined;
afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  linked.length = 0;
  vi.clearAllMocks();
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '/');
});
const draw = (node: ReactNode) => {
  root = createRoot(document.createElement('div'));
  act(() => root?.render(node));
};

describe('useAppRouter', () => {
  const take = () => {
    let r: ReturnType<typeof router.useAppRouter> | undefined;
    const Probe = () => {
      r = router.useAppRouter();
      return null;
    };
    draw(<Probe />);
    if (r === undefined) throw new Error('the probe did not render');
    return r;
  };

  it('tags push and replace from the path on show when called, the query and hash left out', () => {
    const r = take();
    window.history.replaceState(null, '', '/clients/abc?tab=plan');
    r.push('/clients/abc/plan?from=today#top');
    expect(next.push).toHaveBeenCalledWith('/clients/abc/plan?from=today#top', {
      transitionTypes: ['nav-forward'],
    });
    r.replace('/clients');
    expect(next.replace).toHaveBeenCalledWith('/clients', { transitionTypes: ['nav-back'] });
  });

  // Prefetching at the press starts in the same tick as the push, so it readies nothing (finding 7, measured); the
  // route is prefetched when its control draws (`useRoutePrefetch`).
  it('only navigates: it prefetches nothing at the press', () => {
    const prefetch = vi.fn<(href: string, o?: unknown) => void>();
    let r: ReturnType<typeof router.useAppRouter> | undefined;
    const Probe = () => {
      r = router.useAppRouter();
      return null;
    };
    draw(
      <prefetchContext.RouterPrefetchContext value={prefetch}>
        <Probe />
      </prefetchContext.RouterPrefetchContext>,
    );
    r?.push('/clients/abc/vitals/new');
    expect(next.push).toHaveBeenCalledTimes(1);
    expect(prefetch).not.toHaveBeenCalled();
  });

  it('leaves back untyped, like the browser Back', () => {
    take().back();
    expect(next.back).toHaveBeenCalledExactlyOnceWith();
  });
});

describe('AppLink', () => {
  it('reads no URL while drawing and hands Next its href and props', () => {
    draw(
      <link.AppLink href="/clients/abc?from=list" className="gymos-nav-link" target="_blank">
        Ana
      </link.AppLink>,
    );
    expect(linked).toHaveLength(1);
    const props = linked[0];
    assert.ok(props);
    const { onNavigate, ...rest } = props;
    expect(rest).toEqual({
      href: '/clients/abc?from=list',
      className: 'gymos-nav-link',
      target: '_blank',
    });
    expect(typeof onNavigate).toBe('function');
  });

  it("takes over Next's client navigation and pushes it typed from the path on show at click time", () => {
    draw(<link.AppLink href="/clients/abc/plan">Plan</link.AppLink>);
    const onNavigate = linked[0]?.onNavigate;
    assert.ok(onNavigate);
    window.history.replaceState(null, '', '/clients/abc');
    const preventDefault = vi.fn();
    onNavigate({ preventDefault });
    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(next.push).toHaveBeenCalledWith('/clients/abc/plan', {
      transitionTypes: ['nav-forward'],
    });
  });
});

describe('useRoutePrefetch', () => {
  const Control = ({ href }: { href: string | readonly string[] | null }) => {
    routePrefetch.useRoutePrefetch(href);
    return null;
  };
  const drawn = (
    prefetch: (href: string, options?: { onInvalidate?: () => void }) => void,
    href: string | readonly string[] | null,
  ) => (
    <prefetchContext.RouterPrefetchContext value={prefetch}>
      <Control href={href} />
    </prefetchContext.RouterPrefetchContext>
  );

  it('prefetches the route once when its control draws, and again only for another route', () => {
    const prefetch = vi.fn<(href: string, o?: unknown) => void>();
    draw(drawn(prefetch, '/clients/abc/vitals/new'));
    act(() => root?.render(drawn(prefetch, '/clients/abc/vitals/new')));
    expect(prefetch.mock.calls.map((c) => c[0])).toEqual(['/clients/abc/vitals/new']);
    act(() => root?.render(drawn(prefetch, '/clients/abc/plan')));
    expect(prefetch.mock.calls.map((c) => c[0])).toEqual([
      '/clients/abc/vitals/new',
      '/clients/abc/plan',
    ]);
  });

  it('prefetches each route of a list once, and not again for an equal list', () => {
    const prefetch = vi.fn<(href: string, o?: unknown) => void>();
    draw(drawn(prefetch, ['/clients/abc/goal/new', '/clients/abc/plan']));
    act(() => root?.render(drawn(prefetch, ['/clients/abc/goal/new', '/clients/abc/plan'])));
    expect(prefetch.mock.calls.map((c) => c[0])).toEqual([
      '/clients/abc/goal/new',
      '/clients/abc/plan',
    ]);
  });

  // `prefetching.md`: Next calls `onInvalidate` when the entry goes stale, and the route is prefetched again.
  it('prefetches again each time Next invalidates the entry, and stops once the control is gone', () => {
    const prefetch = vi.fn<(href: string, options?: { onInvalidate?: () => void }) => void>();
    draw(drawn(prefetch, '/clients/abc/plan'));
    expect(prefetch).toHaveBeenCalledTimes(1);
    const invalidate = prefetch.mock.calls[0]?.[1]?.onInvalidate;
    assert.ok(invalidate);
    act(() => invalidate());
    expect(prefetch.mock.calls.map((c) => c[0])).toEqual([
      '/clients/abc/plan',
      '/clients/abc/plan',
    ]);
    act(() => root?.unmount());
    root = undefined;
    invalidate();
    expect(prefetch).toHaveBeenCalledTimes(2);
  });

  it('prefetches nothing for no route', () => {
    const prefetch = vi.fn<(href: string, o?: unknown) => void>();
    draw(drawn(prefetch, null));
    expect(prefetch).not.toHaveBeenCalled();
  });
});
