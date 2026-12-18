// @vitest-environment jsdom
import type * as ReactModule from 'react';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type * as PlatformModule from '@gymos/platform';
import type * as UiKit from '@gymos/ui';
import type * as FullViewportModule from '../../../packages/app/src/features/shell/full-viewport-frame';
import type * as PanelFrameModule from '../../../packages/app/src/features/shell/panel-frame';
import type * as RouteTransitionViewModule from '../../../packages/app/src/features/shell/route-transition-view';
import type * as PaletteModule from '../../../packages/app/src/features/shell/shell-palette-context';

/**
 * motion.md §4.2 across the two frames (ADR-0028 W4-shell v2, ruling O400): a move between `(viewport)` and
 * `(panel)` mounts one group's frame and hides the other's, and React gives `enter` and `exit` only to a
 * ViewTransition with no DOM node above it in that subtree (react-dom strips the flag at each host node). So
 * each frame's outermost node is a ViewTransition that enters and exits by the navigation's type and never
 * updates: a move inside a frame stays as it was (the panel's own route transition; none on Glass Deck).
 */

// jsdom has no view transitions, so the ViewTransition draws as a marker that carries its props.
vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof ReactModule>();
  return {
    ...actual,
    ViewTransition: ({ children, ...props }: { children: ReactNode }) =>
      actual.createElement('vt-mark', { 'data-props': JSON.stringify(props) }, children),
  };
});
vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));
vi.mock('solito/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/clients/c1/vitals/new',
  useParams: () => ({}),
}));
vi.mock('solito/link', () => ({ Link: ({ children }: { children: ReactNode }) => children }));
vi.mock('../../../packages/app/src/api', () => ({
  useMe: () => ({ data: { userId: 'coach-a', name: 'Coach' } }),
  usePulse: () => ({ isError: false, data: { pulse: { unreadCount: 0 } } }),
  useRoster: () => ({ data: undefined, isPending: false, isError: false }),
  useClientDetail: () => ({ data: undefined, isError: false, refetch: vi.fn() }),
}));

let ui: typeof UiKit;
let platform: typeof PlatformModule;
let palette: typeof PaletteModule;
let deck: typeof FullViewportModule;
let panel: typeof PanelFrameModule;
let view: typeof RouteTransitionViewModule;
beforeAll(async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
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
  ui = await import('@gymos/ui');
  platform = await import('@gymos/platform');
  palette = await import('../../../packages/app/src/features/shell/shell-palette-context');
  deck = await import('../../../packages/app/src/features/shell/full-viewport-frame');
  panel = await import('../../../packages/app/src/features/shell/panel-frame');
  view = await import('../../../packages/app/src/features/shell/route-transition-view');
}, 60_000);

let root: Root | undefined;
afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
});
// The frame draws in a slot of its own; the providers it needs sit outside it and may draw DOM of their own.
const draw = (node: ReactNode) => {
  const host = document.createElement('div');
  root = createRoot(host);
  act(() =>
    root?.render(
      <ui.TamaguiProvider config={ui.tamaguiConfig} defaultTheme="light">
        <platform.GlassProvider>
          <palette.ShellPaletteContext
            value={{ open: false, shortcut: '⌘K', show: () => undefined, hide: () => undefined }}
          >
            <section data-slot="">{node}</section>
          </palette.ShellPaletteContext>
        </platform.GlassProvider>
      </ui.TamaguiProvider>,
    ),
  );
  const slot = host.querySelector('[data-slot]');
  if (slot === null) throw new Error('the slot did not draw');
  return slot;
};
const props = (el: Element | null | undefined) => {
  if (el?.tagName !== 'VT-MARK') throw new Error(`expected a ViewTransition, got ${el?.tagName}`);
  return JSON.parse(el.getAttribute('data-props') ?? '{}') as Record<string, unknown>;
};

describe('the frames enter and exit by the navigation type (O400)', () => {
  it('the Glass Deck frame is one ViewTransition above its main, entering and exiting by type, never updating', () => {
    const host = draw(
      <deck.FullViewportFrame>
        <p>screen</p>
      </deck.FullViewportFrame>,
    );
    expect(host.children).toHaveLength(1);
    expect(props(host.firstElementChild)).toEqual({
      enter: view.BY_TYPE,
      exit: view.BY_TYPE,
      default: 'none',
    });
    expect(host.firstElementChild?.firstElementChild?.getAttribute('role')).toBe('main');
  });

  it('the panel frame is one ViewTransition above all of it, and its own route transition stays inside', () => {
    const host = draw(
      <panel.PanelFrame>
        <p>screen</p>
      </panel.PanelFrame>,
    );
    expect(host.children).toHaveLength(1);
    const outer = host.firstElementChild;
    expect(props(outer)).toEqual({ enter: view.BY_TYPE, exit: view.BY_TYPE, default: 'none' });
    // The sky, the skip link and the panel all sit under it.
    expect(outer?.querySelector('.gymos-skip-link')).not.toBeNull();
    const inner = outer?.querySelectorAll('vt-mark');
    expect(inner).toHaveLength(1);
    expect(props(inner?.[0])).toEqual({ default: view.BY_TYPE });
    expect(inner?.[0]?.textContent).toBe('screen');
  });
});
