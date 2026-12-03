// @vitest-environment jsdom
import { createRef, type ComponentProps, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type * as UiKit from '@gymos/ui';
import type * as AppScreenModule from '../../../packages/app/src/features/shell/app-screen';
import type * as ShellLayoutModule from '../../../packages/app/src/features/shell/shell-layout';
import type * as ShellStylesModule from '../../../packages/app/src/features/shell/shell-styles';

// The web build aliases react-native to react-native-web and react-native-svg to Tamagui's (next.config.mjs).
// RefreshControl is a spy: React Native Web's ScrollView would render it, wrapping the content.
const refreshControl = vi.hoisted(() => vi.fn(() => null));
vi.mock('react-native', async () => ({
  ...(await vi.importActual<object>('react-native-web')),
  RefreshControl: refreshControl,
}));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));
vi.mock('react-native-ui-datepicker', () => ({
  default: () => null,
  useDefaultStyles: () => ({}),
}));
vi.mock('solito/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/',
}));
vi.mock('../../../packages/app/src/api', () => ({
  useMe: () => ({ data: { userId: 'coach-a', name: 'Coach' } }),
  useClientDetail: () => ({ data: undefined, isError: false, refetch: vi.fn() }),
}));

/**
 * F5e on web: the queue row's name link takes a roving tabIndex and forwards its ref, for Today's focus
 * moves, and only a new lead row fades in; AppScreen pins its header on phones, on glass, and draws no refresh control.
 */
let ui: typeof UiKit;
let app: typeof AppScreenModule;
let css: typeof ShellStylesModule;
let media: typeof ShellLayoutModule;
beforeAll(async () => {
  // jsdom has no media queries; a 390 px phone matches none of the shell's min-width queries.
  // The same stand-in as the F6 shell test; React Native Web still listens with the old addListener.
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
  app = await import('../../../packages/app/src/features/shell/app-screen');
  css = await import('../../../packages/app/src/features/shell/shell-styles');
  media = await import('../../../packages/app/src/features/shell/shell-layout');
}, 60_000);

const themed = (node: ReactNode) => (
  <ui.TamaguiProvider config={ui.tamaguiConfig} defaultTheme="light">
    {node}
  </ui.TamaguiProvider>
);
const row = (props: Partial<ComponentProps<typeof UiKit.QueueRow>>) => (
  <ui.QueueRow
    clientId="c3"
    name="Demo client 3"
    reason="Check-in due today"
    onPress={vi.fn()}
    {...props}
  />
);
const tabStop = (props: Partial<ComponentProps<typeof UiKit.QueueRow>>) => {
  document.body.innerHTML = renderToString(themed(row(props)));
  return document.querySelector('[role="link"]')?.getAttribute('tabindex');
};

describe('the queue row on web (F5e)', () => {
  it('keeps the name link a tab stop by default, and applies a passed tabIndex', () => {
    expect(tabStop({})).toBe('0');
    expect(tabStop({ tabIndex: -1 })).toBe('-1');
  });

  it('forwards its ref to the name link, so a screen can move focus to a new lead row', () => {
    const ref = createRef<UiKit.TamaguiElement>();
    const host = document.createElement('div');
    document.body.replaceChildren(host);
    const root = createRoot(host);
    // The ref is set in the commit, which flushSync finishes before it returns.
    flushSync(() => {
      root.render(themed(row({ ref })));
    });
    const link = host.querySelector<HTMLElement>('[role="link"]');
    expect(link).not.toBeNull();
    expect(ref.current).toBe(link);
    (ref.current as HTMLElement | null)?.focus();
    expect(document.activeElement).toBe(link);
    root.unmount();
  });
});

describe("the narrow queue row's fade-in (F5e)", () => {
  // Built in the test, after the setup has loaded the kit.
  const action = () => <button type="button">Start</button>;
  // Paints a row, then repaints it with new props; returns how many parts fade in after each paint.
  const paint = (first: Partial<ComponentProps<typeof UiKit.QueueRow>>) => {
    const host = document.createElement('div');
    document.body.replaceChildren(host);
    const root = createRoot(host);
    const fading = (props: Partial<ComponentProps<typeof UiKit.QueueRow>>) => {
      flushSync(() => {
        root.render(themed(row(props)));
      });
      return host.querySelectorAll('.gymos-motion-enter').length;
    };
    return { first: fading(first), next: fading, done: () => root.unmount() };
  };

  it('fades in the reason and the action of a row that becomes the lead', () => {
    const r = paint({ emphasis: 'quiet', action: action() });
    expect(r.first).toBe(0);
    expect(r.next({ emphasis: 'lead', action: action() })).toBe(2);
    r.done();
  });

  it('draws a lead row at once on first paint, and never fades a safety row', () => {
    const lead = paint({ emphasis: 'lead', action: action() });
    expect(lead.first).toBe(0);
    expect(document.body.textContent).toContain('Check-in due today');
    lead.done();
    const safety = paint({ emphasis: 'quiet' });
    expect(safety.next({ emphasis: 'safety' })).toBe(0);
    expect(document.body.textContent).toContain('Check-in due today');
    safety.done();
  });
});

describe("AppScreen's pinned header and refresh control on web (F5e)", () => {
  const draw = (props: Partial<ComponentProps<typeof AppScreenModule.AppScreen>>) => {
    document.body.innerHTML = renderToString(
      themed(
        <app.AppScreen {...props}>
          <p>Queue</p>
        </app.AppScreen>,
      ),
    );
    return document.querySelector('.gymos-pinned-header');
  };
  const PINNED =
    '.gymos-pinned-header{position:sticky!important;top:calc(56px + env(safe-area-inset-top))}';

  it("pins the header under the top bar on phones, on the top bar's glass", () => {
    const pinned = draw({ pinnedHeader: <p>Chips</p> });
    expect(pinned?.textContent).toBe('Chips');
    expect(css.SHELL_CSS).toContain(`@media ${media.BELOW_TABLET}{${PINNED}}`);
    // The glass sits behind the chips, in a layer the shell hides from the tablet width up.
    const glass = pinned?.querySelector('.gymos-below-tablet > .gymos-glass');
    expect(glass?.getAttribute('data-glass-tier')).toBe('chrome');
    expect(css.SHELL_CSS).toContain(
      `@media ${media.PALETTE_MEDIA}{.gymos-from-tablet{display:flex!important}.gymos-below-tablet{display:none!important}}`,
    );
  });

  it("doesn't pin it from the tablet width up: only the phone rule pins it", () => {
    const pinned = draw({ pinnedHeader: <p>Chips</p> });
    expect(css.SHELL_CSS.split('gymos-pinned-header')).toHaveLength(2);
    expect(pinned).not.toBeNull();
    // Tamagui writes each prop as a class rule in the page, so no element sticks by a prop of its own.
    expect(document.body.innerHTML).not.toContain('position:sticky');
  });

  it('draws no header and no glass when the screen passes none', () => {
    expect(draw({})).toBeNull();
    expect(document.querySelector('.gymos-glass')).toBeNull();
    expect(document.querySelector('p')?.textContent).toBe('Queue');
  });

  it('passes no refresh control on web, so the content is not wrapped', () => {
    refreshControl.mockClear();
    draw({ onRefresh: vi.fn(), refreshing: true });
    expect(refreshControl).not.toHaveBeenCalled();
    expect(document.querySelector('p')?.textContent).toBe('Queue');
  });
});
