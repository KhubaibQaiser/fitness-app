// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type * as UiKit from '@gymos/ui';
import type * as AppShellModule from '../../../packages/app/src/features/shell/app-shell';
import type * as FullViewportModule from '../../../packages/app/src/features/shell/full-viewport-frame';
import type * as PanelFrameModule from '../../../packages/app/src/features/shell/panel-frame';
import type * as RouteMapModule from '../../../packages/app/src/features/shell/route-map';
import { glassDeckVarsCss } from '../../../packages/ui/src/glass-deck/web-vars';
import { stubFinishedWebAnimations } from './web-test-animations';

// The web build aliases react-native to react-native-web and react-native-svg to Tamagui's (next.config.mjs).
const dims = vi.hoisted(() => ({ width: 1440, height: 1000, scale: 1, fontScale: 1 }));
vi.mock('react-native', async () => ({
  ...(await vi.importActual<object>('react-native-web')),
  useWindowDimensions: () => dims,
}));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));

/**
 * PR 391 fix round 1 (S1): the coach shell mounts the Glass Deck navigation once, above every signed-in
 * route, with the current item from the route. The old side navigation, tab bar and bell are gone.
 */

const route = vi.hoisted(() => ({ pathname: '/notifications' }));
const push = vi.hoisted(() => vi.fn());
vi.mock('solito/navigation', () => ({
  useRouter: () => ({ push, replace: vi.fn(), back: vi.fn() }),
  usePathname: () => route.pathname,
  useParams: () => {
    const [, section, id] = route.pathname.split('/');
    return section === 'clients' && id !== undefined && id !== 'new' ? { clientId: id } : {};
  },
}));
vi.mock('solito/link', () => ({ Link: ({ children }: { children: ReactNode }) => children }));
vi.mock('../../../packages/app/src/api', () => ({
  useMe: () => ({ data: { userId: 'coach-a', name: 'Coach' } }),
  usePulse: () => ({ isError: false, data: { pulse: { unreadCount: 3 } } }),
  useRoster: () => ({ data: undefined, isPending: false, isError: false }),
  useClientDetail: () => ({ data: undefined, isError: false, refetch: vi.fn() }),
}));
vi.mock('../../../packages/app/src/features/shell/gesture-root/gesture-root', () => ({
  GestureRoot: ({ children }: { children: unknown }) => children,
}));

let ui: typeof UiKit;
let shell: typeof AppShellModule;
let routeMap: typeof RouteMapModule;
let deck: typeof FullViewportModule;
let panel: typeof PanelFrameModule;
// The route's group layout, as Next draws it (ADR-0028 W4-shell v2; route-group-frames.test.tsx pins the folders):
// `(viewport)` for a Glass Deck route and the 404, `(panel)` for the rest.
const routeScreen = (pathname: string) => {
  const entry = routeMap.matchRoute(pathname);
  const screen = <span data-testid="screen">{pathname}</span>;
  return entry === undefined || entry.fullViewport === true ? (
    <deck.FullViewportFrame>{screen}</deck.FullViewportFrame>
  ) : (
    <panel.PanelFrame>{screen}</panel.PanelFrame>
  );
};
let restoreAnimations: (() => void) | undefined;
afterAll(() => restoreAnimations?.());

beforeAll(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  // jsdom has no media queries.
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
  routeMap = await import('../../../packages/app/src/features/shell/route-map');
  deck = await import('../../../packages/app/src/features/shell/full-viewport-frame');
  panel = await import('../../../packages/app/src/features/shell/panel-frame');
}, 60_000);

let root: Root | undefined;
const draw = async (pathname: string) => {
  route.pathname = pathname;
  if (root === undefined) {
    const host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
  }
  const r = root;
  await act(async () => {
    r.render(
      <ui.TamaguiProvider config={ui.tamaguiConfig} defaultTheme="light">
        <shell.AppShell>{routeScreen(pathname)}</shell.AppShell>
      </ui.TamaguiProvider>,
    );
    await Promise.resolve();
  });
};
afterEach(async () => {
  await act(async () => {
    root?.unmount();
    await Promise.resolve();
  });
  root = undefined;
  document.body.innerHTML = '';
});

// The old top bar's breadcrumbs are a navigation landmark of their own, kept.
const navs = () =>
  [...document.querySelectorAll('[role=navigation]')].filter(
    (n) => n.getAttribute('aria-label') !== 'Breadcrumbs',
  );
const current = () => document.querySelector('[aria-current=page]')?.textContent;

describe('one navigation above every coach screen (shared 9.3, 9.33)', () => {
  it.each([
    ['/', 'Today'],
    ['/notifications', 'Inbox'],
    ['/tools', 'Tools'],
    ['/tools/meals', 'Tools'],
    ['/settings', 'Account'],
    ['/settings/meal-planner', 'Account'],
    ['/clients', 'Clients'],
    ['/clients/new', 'Clients'],
    ['/clients/c1/progress', 'Clients'],
  ])('%s draws the one navigation, named Main, with %s current', async (pathname, item) => {
    await draw(pathname);
    expect(navs().map((n) => n.getAttribute('aria-label'))).toEqual(['Main']);
    expect(current()).toContain(item);
  });

  // ADR-0028 W4-shell v2: the frame is the route group's layout, which Next remounts across `(panel)` and
  // `(viewport)`; the dock sits above both in the shell, so it must stay the same element (shared 9.3, 9.33).
  it('keeps the same navigation element from a panel screen to a Glass Deck screen and back', async () => {
    await draw('/settings/nutrition');
    expect(document.querySelector('[role=banner]')).not.toBeNull();
    const nav = navs()[0];
    await draw('/');
    expect(document.querySelector('[role=banner]')).toBeNull();
    expect(navs()[0]).toBe(nav);
    await draw('/settings/nutrition');
    expect(document.querySelector('[role=banner]')).not.toBeNull();
    expect(navs()[0]).toBe(nav);
    expect(current()).toContain('Account');
  });

  it('has the five places in order; Inbox carries the count in its name, opens the Inbox, and no bell is drawn', async () => {
    await draw('/tools');
    const names = [...(navs()[0]?.querySelectorAll('[role="button"]') ?? [])].map(
      (b) => b.getAttribute('aria-label') ?? b.textContent,
    );
    expect(names).toEqual(['Today', 'Clients', 'Inbox, 3 unread', 'Tools', 'Account']);
    const inbox = document.querySelector<HTMLElement>('[aria-label="Inbox, 3 unread"]');
    await act(async () => {
      inbox?.click();
      await Promise.resolve();
    });
    expect(push).toHaveBeenCalledWith('/notifications', { transitionTypes: ['nav-forward'] });
    expect(document.querySelector('[role=banner] [aria-label^="Inbox"]')).toBeNull();
  });

  it('keeps the old top bar on an old screen (its title) and draws none on a Glass Deck screen', async () => {
    await draw('/settings/nutrition');
    expect(document.querySelector('[role=banner]')?.textContent).toContain('How targets work');
    expect(document.querySelector('[role=main] [data-testid=screen]')).not.toBeNull();
    await draw('/settings/meal-planner');
    expect(document.querySelector('[role=banner]')).toBeNull();
    await draw('/settings');
    expect(document.querySelector('[role=banner]')).toBeNull();
    await draw('/tools');
    expect(document.querySelector('[role=banner]')).toBeNull();
    await draw('/clients');
    expect(document.querySelector('[role=banner]')).toBeNull();
    expect(document.querySelector('[role=main] [data-testid=screen]')).not.toBeNull();
  });
});

// ADR-0028 W4-shell fix: on a `[clientId]` route the page (with its sky and glass) streams in after the static shell,
// so the shell draws the Glass Deck variables itself, once, in the static HTML.
describe('the Glass Deck variables come with the shell', () => {
  const serve = (pathname: string) => {
    route.pathname = pathname;
    return renderToString(
      <html>
        <head />
        <body>
          <ui.TamaguiProvider config={ui.tamaguiConfig} defaultTheme="light">
            <shell.AppShell>{routeScreen(pathname)}</shell.AppShell>
          </ui.TamaguiProvider>
        </body>
      </html>,
    );
  };

  // `/settings/nutrition` is an old screen: its frame draws the sky too, which draws the same sheet.
  it.each(['/clients/c1/progress', '/settings/nutrition'])(
    'puts one gd-vars sheet, with both themes’ variables, in %s’s server HTML before <main>',
    (pathname) => {
      const html = serve(pathname);
      const vars = glassDeckVarsCss();
      expect(vars).toContain(':root{');
      expect(vars).toContain('html.t_dark{');
      expect(html.split(vars).length - 1).toBe(1);
      expect(html.match(/data-href="[^"]*\bgd-vars\b[^"]*"/g)).toHaveLength(1);
      expect(html.indexOf(vars)).toBeGreaterThan(-1);
      expect(html.indexOf(vars)).toBeLessThan(html.indexOf('role="main"'));
    },
  );
});
