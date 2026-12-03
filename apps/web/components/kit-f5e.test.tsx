// @vitest-environment jsdom
import { createRef, type ComponentProps, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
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

// A client render, so Tamagui inserts its atomic CSS and a test can read the rules an element's classes match.
const mount = (node: ReactNode) => {
  const host = document.createElement('div');
  document.body.replaceChildren(host);
  const root = createRoot(host);
  const render = (next: ReactNode) =>
    flushSync(() => {
      root.render(themed(next));
    });
  render(node);
  return { host, render, unmount: () => root.unmount() };
};
const rulesFor = (el: Element | null | undefined, ...needles: string[]) => {
  const classes = el ? [...el.classList] : [];
  return [...document.styleSheets]
    .flatMap((sheet) => [...sheet.cssRules].map((rule) => rule.cssText))
    .filter(
      (rule) =>
        classes.some((c) => rule.includes(`.${c}`)) && needles.every((n) => rule.includes(n)),
    );
};
// A RowGroup item's hairline: an absolute 1 px border.subtle line, its last child.
const hairline = (item: Element) => {
  const line = item.lastElementChild;
  return ['position: absolute', 'height: 1px', 'var(--borderSubtle)'].every(
    (rule) => rulesFor(line, rule).length > 0,
  );
};
// Today's offline copy (the S02 mock), two lines at 390 px.
const OFFLINE = "Showing Today as of 9:41 am. It updates when you're back online.";
const groupRow = (n: number) => (
  <ui.QueueRow
    key={`c${n}`}
    clientId={`c${n}`}
    name={`Demo client ${n}`}
    reason="Due"
    onPress={vi.fn()}
  />
);

describe('RowGroup on web (F5e requirement 4)', () => {
  it('is a list named by its label, one list item per row', () => {
    const m = mount(
      <ui.RowGroup label="Red flags, 3 clients">{[1, 2, 3].map(groupRow)}</ui.RowGroup>,
    );
    const list = m.host.querySelector('[role="list"]');
    expect(list?.getAttribute('aria-label')).toBe('Red flags, 3 clients');
    expect(list?.querySelectorAll(':scope > * > [role="listitem"]')).toHaveLength(3);
    m.unmount();
  });

  // N1: the card's own snapshots are hidden while it moves, so a row left in them would vanish for 220 ms.
  it('gives plain rows their own motion wrapper too, so they stay visible while the card moves (round 7c)', () => {
    const m = mount(<ui.RowGroup label="Due today">{[1, 2].map(groupRow)}</ui.RowGroup>);
    const list = m.host.querySelector('[role="list"]');
    const items = [...m.host.querySelectorAll('[role="listitem"]')];
    // The same shape as a ListRowMotion child: a wrapper under the view transition, holding item and hairline.
    for (const item of items) {
      expect(item.parentElement?.parentElement).toBe(list);
      expect(item.parentElement?.className).toBe('');
    }
    expect(items.map((item) => hairline(item))).toEqual([false, true]);
    m.unmount();
  });

  it('draws n − 1 hairlines, none above the first row, and none above the new first when it leaves', () => {
    const m = mount(<ui.RowGroup label="Due today">{[1, 2, 3].map(groupRow)}</ui.RowGroup>);
    const hairlines = () =>
      [...m.host.querySelectorAll('[role="listitem"]')].map((item) => hairline(item));
    expect(hairlines()).toEqual([false, true, true]);
    m.render(<ui.RowGroup label="Due today">{[2, 3].map(groupRow)}</ui.RowGroup>);
    expect(hairlines()).toEqual([false, true]);
    m.unmount();
  });

  it('draws the hairline as an absolute 1 px line over the row, so every row lays out the same (round 7b)', () => {
    const m = mount(<ui.RowGroup label="Due today">{[1, 2].map(groupRow)}</ui.RowGroup>);
    const items = [...m.host.querySelectorAll('[role="listitem"]')];
    // No border or padding pushes a later row's content down: the first and second rows match.
    for (const item of items) {
      expect(rulesFor(item, 'border-top-width')).toEqual([]);
      expect(rulesFor(item, 'padding-top')).toEqual([]);
      expect(rulesFor(item, 'position: relative').length).toBeGreaterThan(0);
    }
    const line = items[1]?.lastElementChild;
    const ends = ['inset-inline-start: 0px', 'inset-inline-end: 0px'];
    for (const rule of ['top: 0px', ...ends, 'var(--borderSubtle)']) {
      expect(rulesFor(line, rule).length).toBeGreaterThan(0);
    }
    m.unmount();
  });

  it('puts each hairline inside its moving row, and keeps a leaving row until its fade has played (round 7)', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const onExited = vi.fn();
    const moving = (n: number) => (
      <ui.ListRowMotion key={`c${n}`} leaving={n === 1} onExited={onExited}>
        {groupRow(n)}
      </ui.ListRowMotion>
    );
    const m = mount(<ui.RowGroup label="Due today">{[1, 2, 3].map(moving)}</ui.RowGroup>);
    const list = m.host.querySelector('[role="list"]');
    const items = [...m.host.querySelectorAll('[role="listitem"]')];
    // The motion wrapper is the row's top DOM node (React gives `exit` only there), and it holds the hairline.
    for (const item of items) expect(item.parentElement?.parentElement).toBe(list);
    expect(items.map((item) => hairline(item))).toEqual([false, true, true]);
    const leaving = items[0]?.parentElement;
    expect(leaving?.className).toContain('gymos-row-leaving');
    expect(items[1]?.parentElement?.className).not.toContain('gymos-row-leaving');
    // Round 7c: the exit leg's timer (fast, 140 ms), not the fade's end event, which may never arrive.
    vi.advanceTimersByTime(139);
    expect(onExited).not.toHaveBeenCalled();
    expect(m.host.textContent).toContain('Demo client 1');
    vi.advanceTimersByTime(1);
    expect(onExited).toHaveBeenCalledTimes(1);
    m.unmount();
    vi.useRealTimers();
  });

  it('cancels the exit when the row stops leaving before its fade has played (round 7c)', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const onExited = vi.fn();
    const group = (leaving: boolean) => (
      <ui.RowGroup label="Due today">
        <ui.ListRowMotion key="c1" leaving={leaving} onExited={onExited}>
          {groupRow(1)}
        </ui.ListRowMotion>
      </ui.RowGroup>
    );
    const m = mount(group(true));
    vi.advanceTimersByTime(100);
    m.render(group(false));
    expect(m.host.querySelector('.gymos-row-leaving')).toBeNull();
    vi.advanceTimersByTime(200);
    expect(onExited).not.toHaveBeenCalled();
    m.unmount();
    vi.useRealTimers();
  });

  it("draws Card's face and shadow on a frame that doesn't clip, and clips the rows inside it at radius 13", () => {
    const m = mount(<ui.RowGroup label="Due today">{[1].map(groupRow)}</ui.RowGroup>);
    const list = m.host.querySelector('[role="list"]');
    // The shadowed face: radius 14, the shadow, no padding, and no clip (iOS would clip its own shadow).
    const face = list?.parentElement;
    expect(rulesFor(face, 'border-radius', '14px').length).toBeGreaterThan(0);
    expect(rulesFor(face, 'box-shadow').length).toBeGreaterThan(0);
    expect(rulesFor(face, 'padding', '16px')).toEqual([]);
    expect(rulesFor(face, 'overflow')).toEqual([]);
    // The clip: 14 less the 1 px border, so the corners meet.
    expect(rulesFor(list, 'overflow', 'hidden').length).toBeGreaterThan(0);
    expect(rulesFor(list, 'border-radius', '13px').length).toBeGreaterThan(0);
    m.unmount();
  });
});

describe('the kit conformance fixes on web (F5e round 5)', () => {
  it("draws the queue row's name in the headline role (K1), not the shared row title's body size", () => {
    const m = mount(groupRow(4));
    const name = m.host.querySelector('[role="link"]');
    const phone = (role: 'headline' | 'body') =>
      String(ui.TYPE_ROLE_STYLES[role].fontSize).split(' ')[0];
    expect(phone('headline')).not.toBe(phone('body'));
    expect(rulesFor(name, `font-size: ${phone('headline')}`).length).toBeGreaterThan(0);
    m.unmount();
  });

  it("steps the draft chip's dashed border to border.controlStrong on a hovered or pressed row (K5)", () => {
    const m = mount(
      <ui.QueueRow
        clientId="c5"
        name="Demo client 5"
        reason="Plan drafted"
        status={{ tone: 'draft', label: 'Draft plan' }}
        onPress={vi.fn()}
      />,
    );
    const chipId = m.host.querySelector('[role="link"]')?.getAttribute('aria-describedby');
    const chip = document.getElementById(String(chipId));
    for (const state of [':hover', ':active']) {
      expect(rulesFor(chip, `.t_group_row${state}`, 'borderControlStrong')).toHaveLength(1);
    }
    m.unmount();
  });

  it("draws the banner's action as an underlined text-link button, under the text on phones (K6)", () => {
    const onPress = vi.fn();
    const m = mount(
      <ui.AlertBanner tone="info" title="You're offline" action={{ label: 'Try again', onPress }}>
        {OFFLINE}
      </ui.AlertBanner>,
    );
    // A button, not a link: it acts in place (Phase 2's ruling).
    expect(m.host.querySelector('[role="link"]')).toBeNull();
    const button = m.host.querySelector<HTMLElement>('[role="button"]');
    expect(button?.textContent).toBe('Try again');
    expect(button?.getAttribute('tabindex')).toBe('0');
    expect(rulesFor(button, 'min-height: 44px').length).toBeGreaterThan(0);
    const label = button?.firstElementChild as HTMLElement | null;
    expect(rulesFor(label, 'underline').length).toBeGreaterThan(0);
    // Nothing clips the label's line box, or the 3 px-offset underline below it would go (B1).
    expect(rulesFor(label, 'overflow')).toEqual([]);
    expect(label?.style.overflow).toBe('');
    expect(rulesFor(label, 'white-space: nowrap').length).toBeGreaterThan(0);
    // Phones: a line of its own, indented past the 18 px icon and the 12 px gap to the text's column.
    const slot = button?.parentElement;
    expect(rulesFor(slot, 'width: 100%').length).toBeGreaterThan(0);
    expect(rulesFor(slot, '30px').length).toBeGreaterThan(0);
    button?.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
    button?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(onPress).toHaveBeenCalledTimes(2);
    m.unmount();
  });

  it("keeps a two-line body in the text column beside the icon, the mock's grid column 2 (K6)", () => {
    const onPress = vi.fn();
    const m = mount(
      <ui.AlertBanner tone="info" title="You're offline" action={{ label: 'Try again', onPress }}>
        {OFFLINE}
      </ui.AlertBanner>,
    );
    // An automatic basis (the legacy `flex`) makes the column as wide as its one-line text, so it wraps under
    // the icon; a zero basis keeps it on the icon's line at any length (B2).
    const body = [...m.host.querySelectorAll('span')].find((el) => el.textContent === OFFLINE);
    const column = body?.parentElement;
    expect(rulesFor(column, 'flex-basis: 0').length).toBeGreaterThan(0);
    expect(rulesFor(column, 'flex-basis: auto')).toEqual([]);
    expect(rulesFor(column, 'flex-grow: 1').length).toBeGreaterThan(0);
    expect(rulesFor(column, 'min-width: 0').length).toBeGreaterThan(0);
    m.unmount();
  });

  it('draws the wifi-off and circle-check glyphs from the mock (K9)', () => {
    const html = (node: ReactNode) => renderToString(themed(node));
    expect(html(<ui.WifiOff size={18} />)).toContain('m2 2 20 20');
    expect(html(<ui.CircleCheck size={18} />)).toContain('m9 12 2 2 4-4');
  });
});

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
  // With a stuck pinned header on the page, the phone rule takes the glass off the top bar.
  const BAR_UNDER_PINNED = ':root:has(.gymos-pinned-header[data-stuck]) [data-top-bar]';
  // The phone bar is 52 px (the F6 and S02 mocks), so the pin offset, the watched line and the glass follow it.
  const NAMED = 'view-transition-name:shell-pinned';
  const PHONE =
    `.gymos-pinned-header{position:sticky!important;top:calc(52px + env(safe-area-inset-top));${NAMED}}` +
    '.gymos-pinned-sentinel{top:calc(-52px - env(safe-area-inset-top))!important}' +
    '.gymos-pinned-header:not([data-stuck]) .gymos-pinned-glass{display:none!important}' +
    '.gymos-pinned-header[data-stuck] .gymos-pinned-glass{top:calc(-52px - env(safe-area-inset-top))!important}' +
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

  // The two tests below stub IntersectionObserver; a failed assertion must not leak the stub.
  afterEach(() => vi.unstubAllGlobals());

  it('is stuck from the start with nothing above it, and watches nothing', () => {
    const observe = vi.fn();
    vi.stubGlobal('IntersectionObserver', observe);
    const m = mount(
      <app.AppScreen pinnedHeader={<p>Chips</p>}>
        <p>Queue</p>
      </app.AppScreen>,
    );
    expect(m.host.querySelector('.gymos-pinned-header')?.hasAttribute('data-stuck')).toBe(true);
    expect(m.host.querySelector('.gymos-pinned-sentinel')).toBeNull();
    expect(observe).not.toHaveBeenCalled();
    m.unmount();
  });

  it('with `beforePinned`, `data-stuck` follows what the observer reports for the line above it (wiring, not geometry)', () => {
    type Entry = { isIntersecting: boolean; boundingClientRect: { top: number } };
    const seen: { report: (entries: Entry[]) => void; target?: Element | undefined }[] = [];
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        private readonly at: (typeof seen)[number];
        constructor(report: (entries: Entry[]) => void) {
          this.at = { report };
          seen.push(this.at);
        }
        observe(target: Element) {
          this.at.target = target;
        }
        disconnect() {
          this.at.target = undefined;
        }
      },
    );
    const m = mount(
      <app.AppScreen pinnedHeader={<p>Chips</p>} beforePinned={<p>Scope switch</p>}>
        <p>Queue</p>
      </app.AppScreen>,
    );
    const header = m.host.querySelector('.gymos-pinned-header');
    const stuck = () => header?.hasAttribute('data-stuck');
    // The watched line is the header's previous sibling, after `beforePinned`, and takes no room.
    const line = m.host.querySelector('.gymos-pinned-sentinel');
    expect(seen).toHaveLength(1);
    expect(seen[0]?.target).toBe(line);
    expect(line?.nextElementSibling).toBe(header);
    expect(line?.previousElementSibling?.textContent).toBe('Scope switch');
    expect(rulesFor(line, 'margin-bottom: -1px').length).toBeGreaterThan(0);
    const report = (isIntersecting: boolean, top: number) =>
      flushSync(() => seen[0]?.report([{ isIntersecting, boundingClientRect: { top } }]));
    // At rest: no glass, and the bar keeps its own.
    expect(stuck()).toBe(false);
    report(true, 80);
    expect(stuck()).toBe(false);
    // Below the fold (a long `beforePinned`) is out of view too, but not stuck.
    report(false, 900);
    expect(stuck()).toBe(false);
    report(false, -4);
    expect(stuck()).toBe(true);
    report(true, 0);
    expect(stuck()).toBe(false);
    // Two changes in one callback: the last entry is where the line is now.
    flushSync(() =>
      seen[0]?.report([
        { isIntersecting: true, boundingClientRect: { top: 0 } },
        { isIntersecting: false, boundingClientRect: { top: -4 } },
      ]),
    );
    expect(stuck()).toBe(true);
    m.unmount();
    expect(seen[0]?.target).toBeUndefined();
  });

  it('draws the strip glass and drops the bar glass only under `data-stuck`', () => {
    const rules = PHONE.split('}').filter((rule) => /pinned-glass|data-top-bar/.test(rule));
    expect(rules).toHaveLength(4);
    // Every rule that shows the strip's glass or strips the bar's needs the flag; one hides the glass without it.
    expect(rules.filter((rule) => rule.includes('.gymos-pinned-header[data-stuck]'))).toHaveLength(
      3,
    );
    expect(rules.filter((rule) => rule.includes(':not([data-stuck])'))).toEqual([
      '.gymos-pinned-header:not([data-stuck]) .gymos-pinned-glass{display:none!important',
    ]);
    // The swap is a cut: no rule of the pinned header animates.
    expect(PHONE.replace(NAMED, '')).not.toMatch(/transition|animation/);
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

/** The S02 conformance rows that live in the shell and the kit. Each value is the approved mocks' CSS. */
describe("the shell and kit rows Today's mock needs (S02 conformance 2)", () => {
  const has = (el: Element | null | undefined, ...needles: string[]) =>
    rulesFor(el, ...needles).length > 0;
  // One test stubs IntersectionObserver (jsdom has none); a failed assertion must not leak the stub.
  afterEach(() => vi.unstubAllGlobals());
  const bar = () => (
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
  );

  it('rows 1, 9, 11, 12: the slots pad 12 and 4 / 12 with 16 px gutters on phones, and take no room from 744 px', async () => {
    const slots = await import('../../../packages/app/src/features/shell/use-app-screen');
    expect(slots.beforePinnedPadding(true)).toEqual({
      paddingTop: '12px tablet:0px desktop:0px',
      paddingHorizontal: '16px tablet:0px desktop:0px',
    });
    expect(slots.pinnedSlotPadding(true)).toEqual({
      paddingTop: '4px tablet:0px desktop:0px',
      paddingBottom: '12px tablet:0px desktop:0px',
      paddingHorizontal: '16px tablet:0px desktop:0px',
    });
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe = vi.fn();
        disconnect = vi.fn();
      },
    );
    const m = mount(
      <app.AppScreen pinnedHeader={<p>Chips</p>} beforePinned={<p>Scope switch</p>}>
        <p>Queue</p>
      </app.AppScreen>,
    );
    const before = m.host.querySelector('.gymos-pinned-sentinel')?.previousElementSibling;
    const strip = m.host.querySelector('.gymos-pinned-header');
    expect(has(before, 'padding-top: 12px')).toBe(true);
    expect(has(strip, 'padding-top: 4px')).toBe(true);
    expect(has(strip, 'padding-bottom: 12px')).toBe(true);
    // From 744 px both wrappers' own padding is zeroed by a media rule, top and bottom included.
    for (const slot of [before, strip]) expect(has(slot, '@media', 'padding-top: 0px')).toBe(true);
    expect(has(strip, '@media', 'padding-bottom: 0px')).toBe(true);
    m.unmount();
  });

  it('row 8: the top bar is 52 px on phones and 64 px from 744 px, and the spacer follows it', () => {
    const m = mount(bar());
    const row = m.host.querySelector('.gymos-safe-top')?.nextElementSibling;
    expect(has(row, 'min-height: 52px')).toBe(true);
    expect(has(row, '@media', 'min-height: 64px')).toBe(true);
    expect(has(row, 'min-height: 56px')).toBe(false);
    expect(css.TOP_BAR_MIN_HEIGHT).toBe('52px tablet:64px desktop:64px');
    expect(css.SHELL_CSS).toContain(
      '.gymos-top-spacer{flex-shrink:0;height:calc(52px + env(safe-area-inset-top))}',
    );
    expect(css.SHELL_CSS).toContain(
      `@media ${media.PALETTE_MEDIA}{.gymos-top-spacer{height:calc(64px + env(safe-area-inset-top))}}`,
    );
    // Nothing is left on the old height: the pin offset, the watched line and the glass are in PHONE above.
    expect(css.SHELL_CSS).not.toContain('56px');
    m.unmount();
  });

  it('row 22: the bars and the pinned strip are their own view-transition groups, and a bar is never cross-faded', async () => {
    const tabs = await import('../../../packages/app/src/features/shell/shell-tab-bar');
    const sheet = css.SHELL_CSS;
    expect(sheet).toContain('[data-top-bar]{view-transition-name:shell-top-bar}');
    expect(sheet).toContain('.gymos-tab-bar{view-transition-name:shell-tab-bar}');
    expect(sheet).toContain('view-transition-name:shell-pinned');
    const both = (part: string) =>
      `::view-transition-${part}(shell-top-bar),::view-transition-${part}(shell-tab-bar)`;
    expect(sheet).toContain(`${both('group')}{animation:none}`);
    // The old image is dropped, not faded: two full-opacity images would leave the old breadcrumb drawn.
    expect(sheet).toContain(`${both('old')}{display:none}`);
    expect(sheet).toContain(`${both('new')}{animation:none}`);
    // The names sit on what the shell draws.
    const m = mount(
      <>
        {bar()}
        <tabs.MobileTabBar activeHref="/settings" overlay="none" />
      </>,
    );
    expect(m.host.querySelector('[data-top-bar]')).not.toBeNull();
    expect(
      m.host.querySelector('.gymos-when-bar.gymos-tab-bar [role="navigation"]'),
    ).not.toBeNull();
    m.unmount();
  });

  it('row 25: the tab bar is 64 px above the home indicator, with a 52 px tab on a 16 px pill and a 24 px icon', async () => {
    const tabs = await import('../../../packages/app/src/features/shell/shell-tab-bar');
    const m = mount(<tabs.MobileTabBar activeHref="/settings" overlay="none" />);
    const nav = m.host.querySelector('[role="navigation"]');
    expect(has(nav, 'padding-top: 8px')).toBe(true);
    expect(has(nav, 'padding-bottom: 4px')).toBe(true);
    const pill = nav?.querySelector('a > *');
    expect(has(pill, 'min-height: 52px')).toBe(true);
    expect(has(pill, 'border-radius', '16px')).toBe(true);
    expect(has(pill, 'border-radius', '999px')).toBe(false);
    expect(pill?.querySelector('svg')?.getAttribute('width')).toBe('24');
    m.unmount();
  });

  it('rows 27, 28: the sidebar draws the mark and brand row with a hairline above the account block; the search field is 380 px', async () => {
    const side = await import('../../../packages/app/src/features/shell/shell-sidebar');
    const search = await import('../../../packages/app/src/features/shell/palette-search-field');
    const m = mount(
      <>
        <side.SideNav activeHref="/settings" name="Demo coach" />
        <search.PaletteSearchField shortcut="Ctrl K" onPress={vi.fn()} />
      </>,
    );
    const brand = [...m.host.querySelectorAll('*')].find((el) => el.textContent === 'GGymOS');
    expect(has(brand, 'min-height: 52px')).toBe(true);
    expect(brand?.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
    expect(has(brand?.firstElementChild, 'var(--actionBg)')).toBe(true);
    const foot = m.host.querySelector('.gymos-side-foot');
    expect(has(foot, 'border-top-width: 1px')).toBe(true);
    expect(has(foot, 'padding-top: 8px')).toBe(true);
    expect(foot?.querySelector('[href="/settings"]')).not.toBeNull();
    expect(has(m.host.querySelector('[role="button"]'), 'width: 380px')).toBe(true);
    m.unmount();
  });

  it('rows 15, 18: a percent-wide bone gets its width from its wrapper, and bones are bg.hover', () => {
    const m = mount(<ui.Skeleton width="62%" height={22} />);
    // React Native Web's Animated.View writes its style inline; Tamagui writes the bone's as class rules.
    const sized = [...m.host.querySelectorAll<HTMLElement>('*')].filter(
      (el) => el.style.width === '62%' || has(el, 'width: 62%'),
    );
    // The pulse wrapper takes the percent (it resolves against the row); the bone fills the wrapper.
    expect(sized).toHaveLength(1);
    const bone = sized[0]?.firstElementChild;
    expect(has(bone, 'width: 100%')).toBe(true);
    expect(has(bone, 'var(--bgHover)')).toBe(true);
    expect(has(bone, 'var(--elevatedBg)')).toBe(false);
    m.unmount();
  });

  it("row 35: the segmented control's check comes after the label", () => {
    const m = mount(
      <ui.SegmentedControl
        options={[
          { value: 'mine', label: 'Mine' },
          { value: 'all', label: 'All coaches' },
        ]}
        value="mine"
        onChange={vi.fn()}
        ariaLabel="Clients shown"
      />,
    );
    const on = m.host.querySelector('[role="radio"][aria-checked="true"]');
    expect(on?.firstElementChild?.textContent).toBe('Mine');
    expect(on?.lastElementChild?.querySelector('svg')).not.toBeNull();
    m.unmount();
  });

  it('row 43: keyboard focus on the name link rings the whole row, inset, and the name drops its own ring', () => {
    const m = mount(row({}));
    const link = m.host.querySelector<HTMLElement>('[role="link"]');
    if (!link) throw new Error('the row drew no name link');
    const frame = link.closest('.t_group_row');
    expect(frame).not.toBeNull();
    // A rule that holds without a `:focus-visible` on the frame itself: the row is not the focused element.
    const ringed = () =>
      rulesFor(frame, 'outline-offset: -2px').some((rule) => !rule.includes(':focus'));
    expect(ringed()).toBe(false);
    // jsdom has no keyboard modality, so the link is told it has visible focus; a pointer focus is the `false` case.
    const visible = vi.spyOn(link, 'matches').mockReturnValue(false);
    flushSync(() => link.focus());
    expect(visible).toHaveBeenCalledWith(':focus-visible');
    expect(ringed()).toBe(false);
    flushSync(() => link.blur());
    visible.mockReturnValue(true);
    flushSync(() => link.focus());
    expect(ringed()).toBe(true);
    expect(has(frame, 'var(--focusRing)')).toBe(true);
    expect(has(link, 'outline-width: 0px')).toBe(true);
    flushSync(() => link.blur());
    expect(ringed()).toBe(false);
    m.unmount();
  });

  it('row 46: a kit button draws an icon before its label, hidden from assistive technology', () => {
    const m = mount(
      <ui.PrimaryButton icon={<ui.Check size={18} />} onPress={vi.fn()}>
        Retry
      </ui.PrimaryButton>,
    );
    const button = m.host.querySelector('[role="button"], button');
    const glyph = button?.querySelector('svg');
    expect(glyph?.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(button?.textContent).toBe('Retry');
    expect(button?.innerHTML.indexOf('<svg')).toBeLessThan(
      button?.innerHTML.indexOf('Retry') ?? -1,
    );
    m.unmount();
  });

  it("row 49: the empty state's hint balances its lines on web", () => {
    const html = renderToString(
      themed(
        <ui.EmptyState title="No clients yet" hint="Add your first client to see them here." />,
      ),
    );
    expect(html).toContain('text-wrap:balance');
  });

  it("row 50: the banner's title and body sit with no gap, as the mocks' margin-less paragraphs", () => {
    const m = mount(
      <ui.AlertBanner tone="info" title="You're offline">
        {OFFLINE}
      </ui.AlertBanner>,
    );
    const body = [...m.host.querySelectorAll('span')].find((el) => el.textContent === OFFLINE);
    expect(body?.parentElement?.textContent).toContain("You're offline");
    expect(rulesFor(body?.parentElement, 'gap')).toEqual([]);
    m.unmount();
  });
});
