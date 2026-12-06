// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type * as UiKit from '@gymos/ui';
import type * as AppScreenModule from '../../../packages/app/src/features/shell/app-screen';
import type * as AppShellModule from '../../../packages/app/src/features/shell/app-shell';
import type * as PaletteModule from '../../../packages/app/src/features/shell/command-palette';
import type * as FocusTrapModule from '../../../packages/app/src/features/shell/focus-trap';
import type * as ShellStylesModule from '../../../packages/app/src/features/shell/shell-styles';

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
vi.mock('../../../packages/app/src/api', () => ({
  useMe: () => ({ data: { userId: 'coach-a', name: 'Coach' } }),
  useRoster: () => ({ data: undefined, isPending: false, isError: false }),
  useClientDetail: () => mockClientDetail,
}));
// The shell's other parts have their own tests; these cases look at the frame, the title and the palette.
// Gesture Handler needs the native module, which jsdom does not have; the root is a pass-through here.
vi.mock('../../../packages/app/src/features/shell/gesture-root', () => ({
  GestureRoot: ({ children }: { children: unknown }) => children,
}));
vi.mock('../../../packages/app/src/features/shell/shell-sidebar', () => ({ SideNav: () => null }));
vi.mock('../../../packages/app/src/features/shell/shell-tab-bar', () => ({
  MobileTabBar: () => null,
}));
vi.mock('../../../packages/app/src/features/shell/shell-bell', () => ({ ShellBell: () => null }));
let mockShell = {};
vi.mock('../../../packages/app/src/features/shell/use-app-shell', () => ({
  useAppShell: () => mockShell,
}));

const shellState = (title: string | null, task = false) => ({
  chrome: { pathname: mockPathname, activeHref: '/tools', allowMobileTabBar: !task },
  crumbs: task
    ? [
        { href: '/clients', label: 'Clients' },
        { href: '/clients/c1', label: null },
        { href: '/clients/c1/check-in', label: 'Check-in' },
      ]
    : [],
  title,
  clientId: 'c1',
  coachName: 'Coach',
  bell: { badge: null, label: 'Inbox' },
  palette: { open: false, show: vi.fn(), hide: vi.fn(), shortcut: '⌘K' },
  overlay: 'none' as const,
  transition: 'nav-peer',
});

let ui: typeof UiKit;
let shell: typeof AppShellModule;
let screenModule: typeof AppScreenModule;
let palette: typeof PaletteModule;
let trap: typeof FocusTrapModule;
let styles: typeof ShellStylesModule;
beforeAll(async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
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
  screenModule = await import('../../../packages/app/src/features/shell/app-screen');
  palette = await import('../../../packages/app/src/features/shell/command-palette');
  trap = await import('../../../packages/app/src/features/shell/focus-trap');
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
    mockShell = shellState('Tools');
    await mount(
      <shell.AppShell>
        <p>Page</p>
      </shell.AppShell>,
    );
    const skip = document.querySelector('a.gymos-skip-link');
    expect(skip?.getAttribute('href')).toBe('#main');
    const main = document.getElementById('main');
    expect(main?.getAttribute('role')).toBe('main');
    expect(main?.textContent).toBe('Page');
  });
});

describe("the phone top bar's title (N3)", () => {
  it("shows a read screen's title", async () => {
    mockShell = shellState('Tools');
    await mount(<shell.AppShell>{null}</shell.AppShell>);
    expect(document.querySelector('[role="banner"]')?.textContent).toContain('Tools');
  });

  it('names the client on the hub, and the task beside Close on a task screen', async () => {
    mockShell = shellState(null);
    await mount(<shell.AppShell>{null}</shell.AppShell>);
    expect(document.querySelector('[role="banner"]')?.textContent).toContain('Demo client 14');
    await flush(() => root?.unmount());

    mockShell = shellState('Check-in', true);
    await mount(<shell.AppShell>{null}</shell.AppShell>);
    const banner = document.querySelector('[role="banner"]');
    expect(banner?.querySelector('[aria-label="Close"]')).not.toBeNull();
    expect(banner?.textContent).toContain('Check-in');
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
    expect(retry).toBeDefined();
    await flush(() => (retry as HTMLElement).click());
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
        <palette.CommandPalette onClose={vi.fn()} />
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
