// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import type * as ReactModule from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type * as RouteTransitionModule from '../../../packages/app/src/features/shell/route-transition';
import type * as ShownUrlModule from '../../../packages/app/src/features/shell/shown-url';

/**
 * ADR-0028 W4-shell v2: the frame comes from the route group, and the panel frame's route transition reads the URL,
 * so a move between two clients' pages runs it, and a panel frame that mounts on a navigation starts from the URL
 * the coach came from, as when the transition lived at the top of the shell. It is the one boundary around a
 * layout's children until the `transitionTypes` follow-up (ADR-0028, owner 2026-12-14).
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const route = vi.hoisted(() => ({ path: '/' }));
const classes = vi.hoisted(() => [] as string[]);
vi.mock('solito/navigation', () => ({ usePathname: () => route.path }));
vi.mock('@gymos/ui', () => ({
  YStack: ({ children }: { children?: ReactNode }) => <main>{children}</main>,
}));
// Records the class each commit hands `<ViewTransition default>`.
vi.mock('react', async (actual) => ({
  ...(await actual<typeof ReactModule>()),
  ViewTransition: ({ default: name, children }: { default: string; children: ReactNode }) => {
    classes.push(name);
    return children;
  },
}));

let transition: typeof RouteTransitionModule;
let shown: typeof ShownUrlModule;
beforeAll(async () => {
  transition = await import('../../../packages/app/src/features/shell/route-transition');
  shown = await import('../../../packages/app/src/features/shell/shown-url');
});

let root: Root | undefined;
afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  classes.length = 0;
});
const draw = (path: string, oldFrame: boolean) => {
  route.path = path;
  root ??= createRoot(document.createElement('div'));
  act(() =>
    root?.render(
      <>
        {oldFrame ? <transition.RouteTransition>page</transition.RouteTransition> : null}
        <shown.ShownUrl />
      </>,
    ),
  );
};

describe('the route transition, read from the URL', () => {
  it('runs between two clients on the same old-frame route (c1 → c2)', () => {
    draw('/clients/c1/plan', true);
    classes.length = 0;
    draw('/clients/c2/plan', true);
    expect(classes).toContain('nav-peer');
    // And settles back to none after the navigation commits, so nothing replays it.
    expect(classes.at(-1)).toBe('none');
  });

  it('starts an old frame that mounts on a navigation from the URL the coach came from', () => {
    draw('/', false);
    draw('/tools/meals', true);
    expect(classes[0]).toBe('nav-peer');
  });
});
