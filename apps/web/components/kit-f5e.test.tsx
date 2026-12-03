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
import type * as ShellTopBarModule from '../../../packages/app/src/features/shell/shell-top-bar';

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
const path = vi.hoisted(() => ({ current: '/' }));
vi.mock('solito/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => path.current,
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
let topBar: typeof ShellTopBarModule;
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
  topBar = await import('../../../packages/app/src/features/shell/shell-top-bar');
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

  // The narrow row draws its reason once, in its own text element.
  const reasonText = () =>
    [...document.querySelectorAll('*')].find(
      (el) => el.childElementCount === 0 && el.textContent === 'Check-in due today',
    );

  it('fades in the reason and the action of a row that becomes the lead, each time it does', () => {
    const r = paint({ emphasis: 'quiet', action: action() });
    expect(r.first).toBe(0);
    expect(r.next({ emphasis: 'lead', action: action() })).toBe(2);
    expect(r.next({ emphasis: 'quiet', action: action() })).toBe(0);
    expect(r.next({ emphasis: 'lead', action: action() })).toBe(2);
    r.done();
  });

  it('fades in the action again when a row that led on first paint goes quiet, then leads again', () => {
    const r = paint({ emphasis: 'lead', action: action() });
    expect(r.first).toBe(0);
    expect(r.next({ emphasis: 'quiet', action: action() })).toBe(0);
    expect(r.next({ emphasis: 'lead', action: action() })).toBe(2);
    const fading = [...document.querySelectorAll('.gymos-motion-enter')];
    expect(fading.some((el) => el.textContent.includes('Start'))).toBe(true);
    r.done();
  });

  it('fades in only the action of a safety row that becomes the lead: its reason stays in place', () => {
    const r = paint({ emphasis: 'safety', action: action() });
    const reason = reasonText();
    expect(reason).toBeDefined();
    expect(r.next({ emphasis: 'lead', action: action() })).toBe(1);
    // The same element, not a re-mounted copy rising in again.
    expect(reasonText()).toBe(reason);
    expect(reason?.closest('.gymos-motion-enter')).toBeNull();
    expect(document.body.textContent).toContain('Start');
    expect(r.next({ emphasis: 'safety', action: action() })).toBe(0);
    expect(reasonText()).toBe(reason);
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
  // With a pinned header on the page, the phone rule takes the glass off the top bar.
  const BAR_UNDER_PINNED = ':root:has(.gymos-pinned-header) [data-top-bar]';
  const PHONE =
    '.gymos-pinned-header{position:sticky!important;top:calc(56px + env(safe-area-inset-top))}' +
    '.gymos-pinned-glass{top:calc(-56px - env(safe-area-inset-top))!important}' +
    `${BAR_UNDER_PINNED}{background-color:transparent!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;box-shadow:none!important;border-bottom-color:transparent!important}` +
    `${BAR_UNDER_PINNED}::after{display:none!important}`;
  const page = (pinnedHeader?: ReactNode) => {
    document.body.innerHTML = renderToString(
      themed(
        <>
          <topBar.ShellTopBar
            overlay="none"
            clientId=""
            crumbs={[]}
            title="Today"
            task={false}
            shortcut="Ctrl K"
            onSearch={vi.fn()}
            bell={null}
          />
          <app.AppScreen pinnedHeader={pinnedHeader}>
            <p>Queue</p>
          </app.AppScreen>
        </>,
      ),
    );
    const glass = [...document.querySelectorAll('.gymos-glass')];
    const dropped = [...document.querySelectorAll(BAR_UNDER_PINNED)];
    return { glass, dropped, drawn: glass.filter((el) => !dropped.includes(el)) };
  };

  it('pins the header under the top bar on phones, on glass that reaches up behind the bar', () => {
    const pinned = draw({ pinnedHeader: <p>Chips</p> });
    expect(pinned?.textContent).toBe('Chips');
    expect(css.SHELL_CSS).toContain(`@media ${media.BELOW_TABLET}{${PHONE}}`);
    // The glass sits behind the chips, in a layer the shell hides from the tablet width up.
    const glass = pinned?.querySelector('.gymos-pinned-glass.gymos-below-tablet > .gymos-glass');
    expect(glass?.getAttribute('data-glass-tier')).toBe('chrome');
    expect(css.SHELL_CSS).toContain(
      `@media ${media.PALETTE_MEDIA}{.gymos-from-tablet{display:flex!important}.gymos-below-tablet{display:none!important}}`,
    );
  });

  it('keeps one glass surface above the content on phones: the top bar and the pinned chips share it', () => {
    const pinned = page(<p>Chips</p>);
    expect(pinned.glass).toHaveLength(2);
    // The bar's glass is the one the phone rule drops; the chips' glass is the only one left drawn.
    expect(pinned.dropped).toHaveLength(1);
    expect(pinned.dropped[0]?.querySelector('.gymos-safe-top')).not.toBeNull();
    expect(pinned.drawn).toHaveLength(1);
    expect(pinned.drawn[0]?.closest('.gymos-pinned-glass')).not.toBeNull();
    // With no pinned header, the bar keeps its own glass.
    const plain = page();
    expect(plain.dropped).toHaveLength(0);
    expect(plain.drawn).toHaveLength(1);
  });

  it("doesn't pin it after a task screen's client line, which the glass would cover", () => {
    path.current = '/clients/c3/check-in';
    const pinned = draw({ pinnedHeader: <p>Chips</p> });
    path.current = '/';
    expect(pinned).toBeNull();
    expect(document.body.textContent).toContain('Chips');
    expect(document.querySelector('.gymos-glass')).toBeNull();
  });

  it("doesn't pin it from the tablet width up: only the phone rule pins it", () => {
    const pinned = draw({ pinnedHeader: <p>Chips</p> });
    expect(css.SHELL_CSS.replace(`@media ${media.BELOW_TABLET}{${PHONE}}`, '')).not.toContain(
      'gymos-pinned',
    );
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
