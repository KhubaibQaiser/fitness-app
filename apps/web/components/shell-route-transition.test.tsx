// @vitest-environment jsdom
import { act, Suspense, use, type ReactNode } from 'react';
import type * as ReactModule from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type * as RouteTransitionModule from '../../../packages/app/src/features/shell/route-transition/route-transition';

/**
 * ADR-0028 (O362): F4's route transition takes its class from the navigation's transition type (Next 16
 * `view-transitions.md`, `transitionTypes`), so it reads no URL and needs no Suspense around the panel's content.
 */

vi.mock('solito/navigation', () => ({
  usePathname: () => {
    throw new Error('the route transition must not read the URL');
  },
}));
vi.mock('@gymos/ui', () => ({
  YStack: ({ children }: { children?: ReactNode }) => <main>{children}</main>,
}));
// Records the props each render hands `<ViewTransition>`.
const props = vi.hoisted(() => [] as Record<string, unknown>[]);
vi.mock('react', async (actual) => ({
  ...(await actual<typeof ReactModule>()),
  ViewTransition: ({ children, ...rest }: { children: ReactNode }) => {
    props.push(rest);
    return children;
  },
}));

let transition: typeof RouteTransitionModule;
beforeAll(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  transition =
    await import('../../../packages/app/src/features/shell/route-transition/route-transition');
});

let root: Root | undefined;
let host: HTMLElement | undefined;
afterAll(() => vi.unstubAllGlobals());
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = undefined;
  props.length = 0;
});
const draw = (node: ReactNode) => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  act(() => root?.render(node));
};

describe('the route transition, from the navigation type', () => {
  it('maps each type to its class for enter, exit and update; no type runs nothing', () => {
    draw(<transition.RouteTransition mainId="m">page</transition.RouteTransition>);
    expect(props).toEqual([
      {
        default: {
          'nav-forward': 'nav-forward',
          'nav-back': 'nav-back',
          'nav-peer': 'nav-peer',
          default: 'none',
        },
      },
    ]);
    expect(host?.querySelector('main')?.textContent).toBe('page');
  });

  it('has no Suspense of its own: a page that suspends reaches the boundary above the layout', () => {
    // A promise that never settles: the page stays suspended.
    const never = new Promise<never>(() => undefined);
    const Pending = () => use(never);
    draw(
      <Suspense fallback={<i data-outer />}>
        <transition.RouteTransition mainId="m">
          <Pending />
        </transition.RouteTransition>
      </Suspense>,
    );
    expect(host?.querySelector('[data-outer]')).not.toBeNull();
    expect(host?.querySelector('main')).toBeNull();
  });
});
