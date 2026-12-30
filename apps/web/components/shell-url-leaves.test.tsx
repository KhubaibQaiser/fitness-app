// @vitest-environment jsdom
import { act, Suspense, use, type ReactNode } from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type * as UiKit from '@gymos/ui';
import type * as AppShellModule from '../../../packages/app/src/features/shell/app-shell';
import type * as FullViewportModule from '../../../packages/app/src/features/shell/full-viewport-frame';
import type * as PanelFrameModule from '../../../packages/app/src/features/shell/panel-frame';
import { stubFinishedWebAnimations } from './web-test-animations';

// The web build aliases react-native to react-native-web and react-native-svg to Tamagui's (next.config.mjs).
vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));

/**
 * ADR-0028 W4-shell v2: the shell and its frames draw without the URL, which Next cannot read while it builds the
 * static shell of a `[clientId]` route. Only leaves read it: the dock (after hydration on a hard load, at once on a client navigation), the panel's `RouteBar` (O363),
 * and the clients deck; the panel's route transition reads none (`transitionTypes`, PR 508). Here
 * the URL suspends, as it does in that prerender, and the frame must still draw.
 */

const url = vi.hoisted((): { pathname: string | Promise<string> } => ({ pathname: '/' }));
vi.mock('solito/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: function usePathname() {
    const { pathname } = url;
    return typeof pathname === 'string' ? pathname : use(pathname);
  },
  useParams: () => ({}),
}));
vi.mock('solito/link', () => ({ Link: ({ children }: { children: ReactNode }) => children }));
vi.mock('../../../packages/app/src/api', () => ({
  useMe: () => ({ data: { userId: 'coach-a', name: 'Coach' } }),
  usePulse: () => ({ isError: false, data: { pulse: { unreadCount: 0 } } }),
  useRoster: () => ({ data: undefined, isPending: false, isError: false }),
  useClientDetail: () => ({ data: undefined, isError: false, refetch: vi.fn() }),
}));
vi.mock('../../../packages/app/src/features/shell/gesture-root/gesture-root', () => ({
  GestureRoot: ({ children }: { children: unknown }) => children,
}));

let ui: typeof UiKit;
let shell: typeof AppShellModule;
let deck: typeof FullViewportModule;
let panel: typeof PanelFrameModule;
let restoreAnimations: (() => void) | undefined;
afterAll(() => restoreAnimations?.());

beforeAll(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  // jsdom has no media queries. React Native Web still listens with the old addListener.
  window.matchMedia = (query: string) => {
    const mql = {
      media: query,
      matches: false,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    };
    return mql;
  };
  // jsdom has no Web Animations; the entrance is not what these cases read.
  restoreAnimations = stubFinishedWebAnimations();
  ui = await import('@gymos/ui');
  shell = await import('../../../packages/app/src/features/shell/app-shell');
  deck = await import('../../../packages/app/src/features/shell/full-viewport-frame');
  panel = await import('../../../packages/app/src/features/shell/panel-frame');
}, 60_000);

/** The URL as a `[clientId]` route's static shell sees it: unknown until `resolve`. */
const urlUnknownUntil = (path: string) => {
  const settle: { resolve: () => void } = {
    resolve: () => {
      throw new Error('the URL was resolved before its promise existed');
    },
  };
  url.pathname = new Promise<string>((resolve) => {
    settle.resolve = () => resolve(path);
  });
  return () => settle.resolve();
};

const OUTER = '<i data-outer-fallback=""></i>';
const tree = (node: ReactNode) => (
  <ui.TamaguiProvider config={ui.tamaguiConfig} defaultTheme="light">
    <Suspense fallback={<i data-outer-fallback="" />}>
      <shell.AppShell>{node}</shell.AppShell>
    </Suspense>
  </ui.TamaguiProvider>
);

const serve = (node: ReactNode) => renderToString(tree(node));

describe('the frame never reads the URL while drawing', () => {
  it('the Glass Deck frame: the shell and its main draw, and no dock, while the URL is unknown', () => {
    urlUnknownUntil('/clients/c1/progress');
    const html = serve(
      <deck.FullViewportFrame>
        <p>Screen</p>
      </deck.FullViewportFrame>,
    );
    expect(html).not.toContain(OUTER);
    expect(html).toContain('role="main"');
    expect(html).toContain('<p>Screen</p>');
    // The dock reads the URL; it draws after hydration, never in the server HTML.
    expect(html).not.toContain('aria-label="Main"');
  });

  it('the panel frame: the top bar and its search field draw, with no title, Close or crumbs', () => {
    urlUnknownUntil('/clients/c1/vitals/new');
    const html = serve(
      <panel.PanelFrame>
        <p>Screen</p>
      </panel.PanelFrame>,
    );
    expect(html).not.toContain(OUTER);
    expect(html).toContain('role="banner"');
    expect(html).toContain('aria-label="Search clients and actions');
    expect(html).not.toContain('aria-label="Close"');
    // The crumbs' landmark draws empty: no tab root, no client, no task.
    expect(html).not.toContain('Clients');
    expect(html).not.toContain('Weigh-in and vitals');
  });
});

let root: Root | undefined;
afterEach(async () => {
  await act(async () => {
    root?.unmount();
    await Promise.resolve();
  });
  root = undefined;
  document.body.innerHTML = '';
});

/** What React recovered from while hydrating; each case says which it expects. */
const recoverable: string[] = [];
// How many recoverable errors React reports for the aborted prerender (measured: 4); an empty list would fail.
const RECOVERED = 4;

/** The server's HTML in a host, then hydrated: the real `useInBrowser` is false for the hydration, true after it. */
const hydrate = async (node: ReactNode) => {
  recoverable.length = 0;
  const host = document.createElement('div');
  host.innerHTML = renderToString(tree(node));
  document.body.append(host);
  await act(async () => {
    root = hydrateRoot(host, tree(node), {
      onRecoverableError: (error) => recoverable.push(String(error)),
    });
    await Promise.resolve();
  });
  return host;
};

describe('the dock and the real useInBrowser', () => {
  it('is absent from the server HTML and present after hydration', async () => {
    url.pathname = '/';
    const node = (
      <deck.FullViewportFrame>
        <p>Screen</p>
      </deck.FullViewportFrame>
    );
    expect(renderToString(tree(node))).not.toContain('aria-label="Main"');
    const host = await hydrate(node);
    expect(host.querySelector('[aria-label="Main"]')).not.toBeNull();
    expect(recoverable).toEqual([]);
  });
});

describe("the panel's RouteBar leaf (O363)", () => {
  it('draws the bar without the title until the URL is known, then the title, Close and crumbs', async () => {
    const known = urlUnknownUntil('/clients/c1/vitals/new');
    const host = await hydrate(
      <panel.PanelFrame>
        <p>Screen</p>
      </panel.PanelFrame>,
    );
    // The prerender suspends on the unknown URL, so React replaces its aborted HTML on the client: that, and only that.
    expect(recoverable).toHaveLength(RECOVERED);
    expect(
      recoverable.every((e) => /server rendering aborted due to|does not support Suspense/.test(e)),
    ).toBe(true);
    const banner = () => host.querySelector('[role="banner"]');
    expect(banner()).not.toBeNull();
    expect(banner()?.querySelector('[aria-label^="Search clients"]')).not.toBeNull();
    expect(banner()?.textContent).not.toContain('Weigh-in and vitals');
    expect(banner()?.querySelector('[aria-label="Close"]')).toBeNull();
    expect(banner()?.querySelector('[aria-label="Breadcrumbs"]')?.textContent).toBe('');

    await act(async () => {
      known();
      await Promise.resolve();
    });
    expect(banner()?.querySelector('.gymos-below-tablet')?.textContent).toContain(
      'Weigh-in and vitals',
    );
    expect(banner()?.querySelector('[aria-label="Close"]')).not.toBeNull();
    expect(banner()?.querySelector('[aria-label="Breadcrumbs"]')?.textContent).toContain('Clients');
  });
});
