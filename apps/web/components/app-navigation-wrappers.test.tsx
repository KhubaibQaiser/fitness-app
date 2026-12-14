// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type * as AppLinkModule from '../../../packages/app/src/features/shell/app-link';
import type * as RouterModule from '../../../packages/app/src/features/shell/use-app-router';

/** The two navigation wrappers (ADR-0028, O362): each hands Next the route transition's type. */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const next = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }));
// Neither wrapper may read the URL while drawing (Next `use-pathname.md`, "Cache Components"), so this throws.
vi.mock('solito/navigation', () => ({
  useRouter: () => next,
  usePathname: () => {
    throw new Error('a navigation wrapper read the URL while drawing');
  },
}));
const linked = vi.hoisted(() => [] as Record<string, unknown>[]);
vi.mock('solito/link', () => ({
  Link: ({ children, ...rest }: { children: ReactNode }) => {
    linked.push(rest);
    return children;
  },
}));

let link: typeof AppLinkModule;
let router: typeof RouterModule;
beforeAll(async () => {
  link = await import('../../../packages/app/src/features/shell/app-link');
  router = await import('../../../packages/app/src/features/shell/use-app-router');
});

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

  it('leaves back untyped, like the browser Back', () => {
    expect(take().back).toBe(next.back);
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
    const { onNavigate, ...rest } = linked[0] as { onNavigate: unknown };
    expect(rest).toEqual({
      href: '/clients/abc?from=list',
      className: 'gymos-nav-link',
      target: '_blank',
    });
    expect(typeof onNavigate).toBe('function');
  });

  it("takes over Next's client navigation and pushes it typed from the path on show at click time", () => {
    draw(<link.AppLink href="/clients/abc/plan">Plan</link.AppLink>);
    const { onNavigate } = linked[0] as { onNavigate: (e: { preventDefault: () => void }) => void };
    window.history.replaceState(null, '', '/clients/abc');
    const preventDefault = vi.fn();
    onNavigate({ preventDefault });
    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(next.push).toHaveBeenCalledWith('/clients/abc/plan', {
      transitionTypes: ['nav-forward'],
    });
  });
});
