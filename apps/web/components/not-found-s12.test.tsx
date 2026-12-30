// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from 'vitest';
import type * as Platform from '@gymos/platform';
import type * as UiKit from '@gymos/ui';
import type * as NotFoundModule from '../../../packages/app/src/features/not-found/not-found-deck-screen';
import type * as AppShellModule from '../../../packages/app/src/features/shell/app-shell';
import type * as CoachNotFoundModule from '../app/(coach)/not-found';
import { stubFinishedAccountAnimations } from './account-test-fixtures';

// The web build aliases react-native to react-native-web and react-native-svg to Tamagui's (next.config.mjs).
const dims = vi.hoisted(() => ({ width: 390, height: 844, scale: 1, fontScale: 1 }));
vi.mock('react-native', async () => ({
  ...(await vi.importActual<object>('react-native-web')),
  useWindowDimensions: () => dims,
}));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));

/**
 * S12 (inbox design.md 5.12, 5.13, 9.1): the 404 inside the shell (the dock with no current item, no old top
 * bar) and in the public layout (the wordmark, the theme button, one way back), each a section named by its
 * heading, with the deck hidden from assistive technology.
 */

const route = vi.hoisted(() => ({ pathname: '/nope' }));
const push = vi.hoisted(() => vi.fn());
vi.mock('solito/navigation', () => ({
  useRouter: () => ({ push, replace: vi.fn(), back: vi.fn() }),
  usePathname: () => route.pathname,
}));
vi.mock('solito/link', () => ({ Link: ({ children }: { children: ReactNode }) => children }));
vi.mock('../../../packages/app/src/api', () => ({
  useMe: () => ({ data: { userId: 'coach-a', name: 'Coach' } }),
  usePulse: () => ({ isError: false, data: { pulse: { unreadCount: 3 } } }),
}));
vi.mock('../../../packages/app/src/features/shell/gesture-root/gesture-root', () => ({
  GestureRoot: ({ children }: { children: unknown }) => children,
}));

let animate: MockInstance<Element['animate']>;
let platform: typeof Platform;
let ui: typeof UiKit;
let shell: typeof AppShellModule;
let coachNotFound: typeof CoachNotFoundModule;
let nf: typeof NotFoundModule;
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
  restoreAnimations = stubFinishedAccountAnimations();
  animate = vi.spyOn(Element.prototype, 'animate');
  platform = await import('@gymos/platform');
  ui = await import('@gymos/ui');
  shell = await import('../../../packages/app/src/features/shell/app-shell');
  coachNotFound = await import('../app/(coach)/not-found');
  nf = await import('../../../packages/app/src/features/not-found/not-found-deck-screen');
}, 60_000);

let root: Root | undefined;
const draw = async (node: ReactNode) => {
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  const r = root;
  await act(async () => {
    r.render(
      <ui.TamaguiProvider config={ui.tamaguiConfig} defaultTheme="light">
        <platform.ThemeModeProvider>{node}</platform.ThemeModeProvider>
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
  push.mockClear();
  animate.mockClear();
});

const press = async (name: string) => {
  const el = document.querySelector<HTMLElement>(`[aria-label="${name}"]`);
  if (el === null) throw new Error(`no ${name}`);
  await act(async () => {
    el.click();
    await Promise.resolve();
  });
};
const section = () => document.querySelector('section');
const heading = () => document.querySelector('h1');

describe('the 404 signed in, inside the shell (5.12)', () => {
  it.each(['/nope', '/clients/c1/nope'])(
    '%s: the dock names no current item and no old top bar is drawn',
    async (pathname) => {
      route.pathname = pathname;
      await draw(
        // The coach group's not-found file, as Next draws it in the coach layout's place for children.
        <shell.AppShell>
          <coachNotFound.default />
        </shell.AppShell>,
      );
      expect(document.querySelector('[role=navigation][aria-label=Main]')).not.toBeNull();
      expect(document.querySelector('[aria-current=page]')).toBeNull();
      expect(document.querySelector('[role=banner]')).toBeNull();
      expect(document.querySelector('[role=main] section')).not.toBeNull();
    },
  );

  it('is a section named by its h1, the deck hidden, the sky with neither veil nor vignette', async () => {
    await draw(<nf.NotFoundDeckScreen signedIn />);
    expect(heading()?.textContent).toBe("This screen isn't on the roster");
    expect(section()?.getAttribute('aria-labelledby')).toBe(heading()?.id);
    const hidden = [...document.querySelectorAll('[aria-hidden=true]')];
    expect(hidden.some((el) => el.textContent === '404')).toBe(true);
    expect(document.querySelector('.gd-veil')).toBeNull();
    expect(document.head.textContent + document.body.textContent).toContain(
      '.gd-nf-sky .gd-vig{display:none;}',
    );
  });

  it('"Back to Today" goes to Today and "View clients" to Clients', async () => {
    await draw(<nf.NotFoundDeckScreen signedIn />);
    expect(document.querySelector('[aria-label="Go to sign in"]')).toBeNull();
    await press('Back to Today');
    expect(push).toHaveBeenLastCalledWith('/', { transitionTypes: ['none'] });
    await press('View clients');
    expect(push).toHaveBeenLastCalledWith('/clients', { transitionTypes: ['nav-peer'] });
  });

  it('plays the entrance once: the three deck parts, the title, the line and the buttons', async () => {
    await draw(<nf.NotFoundDeckScreen signedIn />);
    expect(animate.mock.calls).toHaveLength(6);
  });
});

describe('the 404 signed out, the public layout (5.13)', () => {
  it('shows the wordmark, the theme button and one way back, "Go to sign in"', async () => {
    await draw(<nf.NotFoundDeckScreen signedIn={false} />);
    expect(document.body.textContent).toContain('GymOS');
    expect(document.querySelector('[aria-label="Switch to dark theme"]')).not.toBeNull();
    expect(document.querySelector('[aria-label="Back to Today"]')).toBeNull();
    expect(document.querySelector('[role=navigation]')).toBeNull();
    await press('Go to sign in');
    expect(push).toHaveBeenLastCalledWith('/login', { transitionTypes: ['nav-peer'] });
    expect(animate.mock.calls).toHaveLength(8);
  });
});

// ADR-0028 W1a: the static shell paints from the <html> class the head script sets, so nothing below <html> may
// carry a theme. Here because this is the web package's one test that draws the shell with the web providers.
describe('no theme below <html> (ADR-0028 W1a)', () => {
  it('the theme provider draws no theme span; the sky and glass carry no mode or inline mode colour', async () => {
    await draw(
      <shell.AppShell>
        <coachNotFound.default />
      </shell.AppShell>,
    );
    expect(document.querySelector('.gd-sky')).not.toBeNull();
    expect(document.querySelector('.gd-glass')).not.toBeNull();
    expect(document.body.querySelector('.t_sub_theme, .t_light, .t_dark')).toBeNull();
    expect(document.querySelector('.gd-sky[data-gd-mode], .gd-glass[data-gd-mode]')).toBeNull();
    for (const pool of document.querySelectorAll<HTMLElement>('.gd-pool'))
      expect(pool.style.getPropertyValue('--gd-pool-c')).toBe('');
  });
});
