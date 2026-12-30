// @vitest-environment jsdom
import { act, Activity, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type * as UiKit from '@gymos/ui';
import type * as AppScreenModule from '../../../packages/app/src/features/shell/app-screen/app-screen';
import type * as AppShellModule from '../../../packages/app/src/features/shell/app-shell';
import type * as PaletteModule from '../../../packages/app/src/features/shell/command-palette/command-palette';
import type * as FullViewportFrameModule from '../../../packages/app/src/features/shell/full-viewport-frame';
import type * as PanelFrameModule from '../../../packages/app/src/features/shell/panel-frame';
import type * as ShellStylesModule from '../../../packages/app/src/features/shell/shell-styles';
import type * as StaticRouteModule from '../../../packages/app/src/features/shell/static-route';
import type * as FocusTrapModule from '../../../packages/ui/src/components/focus-trap';

// The web build aliases react-native to react-native-web and react-native-svg to Tamagui's (next.config.mjs).
vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));

/**
 * F6 fix round 1 on web, in a DOM: the skip link and the main landmark (N5), Tab kept inside the open
 * palette (N5), the phone top bar's title (N3) and a phone task screen's client line (N3).
 */

let mockPathname = '/tools';
vi.mock('solito/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => mockPathname,
  // The URL's ids, as Next names them: the client of a client route other than intake.
  useParams: () => {
    const [, section, id] = mockPathname.split('/');
    return section === 'clients' && id !== undefined && id !== 'new' ? { clientId: id } : {};
  },
}));
vi.mock('solito/link', () => ({
  Link: ({ children }: { children: ReactNode }) => children,
}));
const loadedClient = {
  data: {
    client: { name: 'Demo client 14' },
    dietaryProfile: {
      restrictions: [
        { type: 'ALLERGY_SEVERE', code: 'allergen:peanut' },
        { type: 'DISLIKE', code: 'celery' },
      ],
    },
  },
  isError: false,
  refetch: vi.fn(),
};
// Read at render time, so a case can swap in a failed load.
let mockClientDetail: object = loadedClient;
// The ids the screens asked for: always the URL's, never a route pattern's `[clientId]`.
const askedClients: string[] = [];
vi.mock('../../../packages/app/src/api', () => ({
  useMe: () => ({ data: { userId: 'coach-a', name: 'Coach' } }),
  useRoster: () => ({ data: undefined, isPending: false, isError: false }),
  useClientDetail: (id: string) => {
    askedClients.push(id);
    return mockClientDetail;
  },
}));
// The shell's other parts have their own tests; these cases look at the frame, the title and the palette.
// Gesture Handler needs the native module, which jsdom does not have; the root is a pass-through here.
vi.mock('../../../packages/app/src/features/shell/gesture-root/gesture-root', () => ({
  GestureRoot: ({ children }: { children: unknown }) => children,
}));
// The navigation has its own test (shell-one-nav.test.tsx); here it is not drawn.
vi.mock('../../../packages/app/src/features/shell/use-shell-ready', () => ({
  useShellReady: () => false,
}));

let ui: typeof UiKit;
let shell: typeof AppShellModule;
let panel: typeof PanelFrameModule;
let viewportFrame: typeof FullViewportFrameModule;
// The `(coach)/(panel)` layout under the coach shell, as Next draws a panel route (ADR-0028 W4-shell v2): its top
// bar reads the title, crumbs and Close from the URL.
const inPanel = (node: ReactNode) => (
  <shell.AppShell>
    <panel.PanelFrame>{node}</panel.PanelFrame>
  </shell.AppShell>
);
let screenModule: typeof AppScreenModule;
let staticRoute: typeof StaticRouteModule;
let palette: typeof PaletteModule;
let trap: typeof FocusTrapModule;
let styles: typeof ShellStylesModule;
beforeAll(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  // jsdom has no media queries; a 390 px phone matches none of the shell's min-width queries.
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
  ui = await import('@gymos/ui');
  shell = await import('../../../packages/app/src/features/shell/app-shell');
  viewportFrame = await import('../../../packages/app/src/features/shell/full-viewport-frame');
  panel = await import('../../../packages/app/src/features/shell/panel-frame');
  screenModule = await import('../../../packages/app/src/features/shell/app-screen/app-screen');
  staticRoute = await import('../../../packages/app/src/features/shell/static-route');
  palette =
    await import('../../../packages/app/src/features/shell/command-palette/command-palette');
  trap = await import('../../../packages/ui/src/components/focus-trap');
  styles = await import('../../../packages/app/src/features/shell/shell-styles');
}, 60_000);

const flush = (run: () => void) =>
  act(async () => {
    run();
    await Promise.resolve();
  });

let root: Root | undefined;
const mount = async (node: ReactNode) => {
  const host = document.createElement('div');
  document.body.append(host);
  const r = createRoot(host);
  root = r;
  await flush(() => {
    r.render(
      <ui.TamaguiProvider config={ui.tamaguiConfig} defaultTheme="light">
        {node}
      </ui.TamaguiProvider>,
    );
  });
};
afterAll(() => vi.unstubAllGlobals());
afterEach(async () => {
  await flush(() => {
    root?.unmount();
  });
  document.body.innerHTML = '';
  mockPathname = '/tools';
  mockClientDetail = loadedClient;
});

const tab = async (el: Element, shiftKey = false) => {
  const event = new KeyboardEvent('keydown', {
    key: 'Tab',
    shiftKey,
    bubbles: true,
    cancelable: true,
  });
  await flush(() => el.dispatchEvent(event));
  return event;
};

describe('the skip link and the main landmark (N5)', () => {
  it('draws the skip link as the mock does: raised, 44 px, 600, shown on focus', () => {
    const css = styles.SHELL_CSS;
    const rule = /\.gymos-skip-link\{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(rule).toContain('background:var(--bgRaised)');
    expect(rule).toContain('min-height:44px');
    expect(rule).toContain('font-weight:600');
    expect(rule).toContain('top:-200px');
    expect(css).toContain('.gymos-skip-link:focus{top:10px}');
  });

  it('jumps to the main landmark', async () => {
    await mount(inPanel(<p>Page</p>));
    const skip = document.querySelector('a.gymos-skip-link');
    const main = document.querySelector('[role=main]');
    expect(main?.id).not.toBe('');
    expect(skip?.getAttribute('href')).toBe(`#${main?.id}`);
    expect(main?.textContent).toBe('Page');
  });

  it('comes before everything else in the shell, on a Glass Deck screen too', async () => {
    await mount(
      <shell.AppShell>
        <viewportFrame.FullViewportFrame>
          <button type="button">First control</button>
        </viewportFrame.FullViewportFrame>
      </shell.AppShell>,
    );
    const main = document.querySelector('[role=main]');
    expect(document.querySelector('a[href], button')?.getAttribute('href')).toBe(`#${main?.id}`);
  });

  // Cache Components keeps a page that was left in the document, hidden (`<Activity>`, Next
  // `preserving-ui-state.md`). Each frame is in one group layout, so the hidden page is a screen of the other group,
  // here a viewport page left for a panel one. A fixed id would be in the document twice for two panel frames, and the
  // skip link would jump to the first one, the hidden frame's (ADR-0028 W4, PR 505 review N9).
  it("targets its own frame when another group's hidden page is kept in the document", async () => {
    await mount(
      <shell.AppShell>
        <Activity mode="hidden">
          <viewportFrame.FullViewportFrame>
            <p>Left</p>
          </viewportFrame.FullViewportFrame>
        </Activity>
        <Activity mode="visible">
          <panel.PanelFrame>
            <p>Shown</p>
          </panel.PanelFrame>
        </Activity>
      </shell.AppShell>,
    );
    const mains = [...document.querySelectorAll('[role=main]')];
    expect(mains.map((m) => m.textContent)).toEqual(['Left', 'Shown']);
    const shown = mains[1];
    expect(shown?.id).not.toBe('');
    expect(document.querySelectorAll(`[id="${shown?.id}"]`)).toHaveLength(1);
    const links = [...document.querySelectorAll('a.gymos-skip-link')];
    expect(links.map((a) => a.getAttribute('href'))).toEqual([`#${shown?.id}`]);
  });
});

// The phone bar drops its glass while a pinned header is stuck under it (`BAR_UNDER_PINNED`). A page Next keeps
// hidden (`<Activity>`) keeps its stuck header in the document, so the rule must not see a hidden one
// (`preserving-ui-state.md`, ADR-0028 W4).
describe('the bar under a stuck header', () => {
  const stuckSelector = () => {
    const rule = /(:root:has\(.*?\)) \[data-top-bar\]\{/.exec(styles.SHELL_CSS)?.[1];
    if (rule === undefined)
      throw new Error('the shell CSS has no rule for the bar under a stuck header');
    return rule.replace(/^:root:has\(/, '').replace(/\)$/, '');
  };

  it('matches a stuck header in shown content, and not one in an Activity that is hidden', async () => {
    const page = (id: string) => <div id={id} className="gymos-pinned-header" data-stuck="" />;
    await mount(
      <>
        <Activity mode="hidden">{page('left')}</Activity>
        <Activity mode="visible">{page('shown')}</Activity>
      </>,
    );
    const matched = [...document.querySelectorAll(stuckSelector())].map((el) => el.id);
    expect(matched).toEqual(['shown']);
  });
});

describe("the phone top bar's title (N3)", () => {
  it("shows a read screen's title", async () => {
    await mount(inPanel(null));
    expect(document.querySelector('[role="banner"]')?.textContent).toContain('Tools');
  });

  // The panel title leaf (ADR-0028 W4-shell v2, O363): the title and Close come from the URL, the client's name
  // in the crumbs from its id. Every route of the `(panel)` group.
  it.each([
    ['/clients/new', 'New client', true],
    ['/clients/c1/plan', 'Plan editor', true],
  ])('%s: the title %s, Close %s', async (path, title, close) => {
    mockPathname = path;
    await mount(inPanel(null));
    const banner = document.querySelector('[role="banner"]');
    const phone = banner?.querySelector('.gymos-below-tablet');
    expect(phone?.textContent).toContain(title);
    expect(phone?.querySelector('[aria-label="Close"]') !== null).toBe(close);
    if (path.startsWith('/clients/c1/'))
      expect(banner?.querySelector('.gymos-from-tablet')?.textContent).toContain('Demo client 14');
  });

  it("names the client on a route whose label is the client's", async () => {
    // No panel route has one today; the leaf still draws the name for a null label (`/clients/[clientId]`).
    mockPathname = '/clients/c1';
    await mount(inPanel(null));
    expect(document.querySelector('[role="banner"] .gymos-below-tablet')?.textContent).toContain(
      'Demo client 14',
    );
  });
});

describe("a phone task screen's client line (N3)", () => {
  it('names the client with a chip per severe allergy only', async () => {
    mockPathname = '/clients/c1/check-in';
    await mount(
      <screenModule.AppScreen>
        <p>Form</p>
      </screenModule.AppScreen>,
    );
    const text = document.body.textContent;
    expect(text).toContain('Demo client 14');
    expect(text).toContain('Severe allergy · Peanut');
    expect(text).not.toContain('Celery');
    expect(askedClients).toContain('c1');
    expect(askedClients).not.toContain('[clientId]');
  });

  it("isn't drawn on a read screen", async () => {
    mockPathname = '/clients/c1';
    await mount(
      <screenModule.AppScreen>
        <p>Hub</p>
      </screenModule.AppScreen>,
    );
    expect(document.body.textContent).not.toContain('Severe allergy');
  });

  // A `loading.tsx` draws the screen in the static shell, where the URL is unknown: the line is its own leaf under
  // Suspense, so the client's name is there when the shell hydrates and the page's commit shifts nothing (ADR-0028 W4).
  it("is drawn in a static shell's skeleton from the URL's client, in its own leaf", async () => {
    mockPathname = '/clients/c1/plan';
    await mount(
      <staticRoute.StaticRoute pattern="/clients/[clientId]/plan">
        <screenModule.AppScreen>
          <p>Skeleton</p>
        </screenModule.AppScreen>
      </staticRoute.StaticRoute>,
    );
    expect(document.body.textContent).toContain('Skeleton');
    expect(document.body.textContent).toContain('Demo client 14');
    expect(document.body.textContent).toContain('Severe allergy · Peanut');
    expect(askedClients).not.toContain('[clientId]');
  });

  it("isn't drawn in a static shell's read screen", async () => {
    mockPathname = '/clients/c1/progress';
    await mount(
      <staticRoute.StaticRoute pattern="/clients/[clientId]/progress">
        <screenModule.AppScreen>
          <p>Skeleton</p>
        </screenModule.AppScreen>
      </staticRoute.StaticRoute>,
    );
    expect(document.body.textContent).not.toContain('Demo client 14');
  });

  it('keeps the last client and severe allergies visible when a background refetch fails', async () => {
    mockClientDetail = { ...loadedClient, isError: true };
    mockPathname = '/clients/c1/check-in';
    await mount(
      <screenModule.AppScreen>
        <p>Form</p>
      </screenModule.AppScreen>,
    );
    expect(document.body.textContent).toContain('Demo client 14');
    expect(document.body.textContent).toContain('Severe allergy · Peanut');
    expect(document.querySelector('[role="alert"]')).toBeNull();
  });

  // Check-in, vitals and the plan editor don't load the client themselves, so the line owns this error.
  it('says the client failed to load, with Try again, instead of hiding the allergies', async () => {
    const refetch = vi.fn();
    mockClientDetail = { data: undefined, isError: true, refetch };
    mockPathname = '/clients/c1/check-in';
    await mount(
      <screenModule.AppScreen>
        <p>Form</p>
      </screenModule.AppScreen>,
    );
    const alert = document.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain(
      "Could not load this client, so their allergies aren't shown.",
    );
    const retry = [...document.querySelectorAll('[role="button"], button')].find(
      (el) => el.textContent === 'Try again',
    );
    if (!(retry instanceof HTMLElement)) throw new Error('Expected a retry button');
    await flush(() => retry.click());
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});

describe("a task screen's footer on web (B3)", () => {
  it('sits in the safe-area wrapper on a task screen, and not on a tab screen', async () => {
    mockPathname = '/clients/c1/check-in';
    await mount(
      <screenModule.AppScreen footer={<p>Save bar</p>}>
        <p>Form</p>
      </screenModule.AppScreen>,
    );
    expect(document.querySelector('.gymos-safe-bottom')?.textContent).toBe('Save bar');
    await flush(() => root?.unmount());

    mockPathname = '/tools';
    await mount(
      <screenModule.AppScreen footer={<p>Save bar</p>}>
        <p>Body</p>
      </screenModule.AppScreen>,
    );
    expect(document.body.textContent).toContain('Save bar');
    expect(document.querySelector('.gymos-safe-bottom')).toBeNull();
  });
});

describe('the palette keeps Tab inside it (N5)', () => {
  beforeAll(() => {
    Element.prototype.scrollIntoView = () => undefined;
  });

  it('wraps from the last stop to the first and back, and lets steps inside pass', () => {
    const dialog = document.createElement('div');
    dialog.innerHTML = '<input id="a"><button id="b">B</button><button id="c">C</button>';
    document.body.append(dialog);
    const byId = (id: string) => {
      const el = document.getElementById(id);
      if (el === null) throw new Error(`no #${id}`);
      return el;
    };
    const [a, b, c] = [byId('a'), byId('b'), byId('c')];
    expect(trap.trapTab(dialog, c, false)).toBe(a);
    expect(trap.trapTab(dialog, a, true)).toBe(c);
    expect(trap.trapTab(dialog, a, false)).toBeNull();
    expect(trap.trapTab(dialog, b, true)).toBeNull();
    expect(trap.trapTab(dialog, document.body, false)).toBe(a);
  });

  it("doesn't let Tab leave the open palette", async () => {
    await mount(
      <>
        <button type="button">Outside</button>
        <palette.CommandPalette open onClose={vi.fn()} />
      </>,
    );
    const field = document.querySelector<HTMLElement>('[role="combobox"]');
    if (field === null) throw new Error('no search field');
    field.focus();
    const event = await tab(field);
    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(field);

    const outside = document.querySelector('button');
    outside?.focus();
    await tab(outside ?? document.body, true);
    expect(document.activeElement).toBe(field);
  });
});
