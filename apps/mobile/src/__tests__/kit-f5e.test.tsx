import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { createRef, type ComponentProps, type ReactElement, type ReactNode } from 'react';
import {
  Animated,
  Dimensions,
  RefreshControl,
  StyleSheet,
  Text,
  type ScrollViewProps,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppScreen } from '@gymos/app/features/shell/app-screen';
import {
  beforePinnedPadding,
  collapsedBarBottom,
  pinnedSlotPadding,
  pinnedStickyIndex,
} from '@gymos/app/features/shell/use-app-screen';
import { PathnameProvider } from '@gymos/platform';
import {
  AlertBanner,
  EmptyState,
  ListRowMotion,
  QueueRow,
  RowGroup,
  SegmentedControl,
  tamaguiConfig,
  TamaguiProvider,
  TYPE_ROLE_STYLES,
  type TamaguiElement,
} from '@gymos/ui';

/**
 * F5e on native: the wide queue row leads its reason with the coach (O142) and forwards its ref; AppScreen
 * draws pull to refresh and a pinned header only when a screen passes them.
 */

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('solito/navigation', () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn(), back: jest.fn() }),
}));
jest.mock('@gymos/app/api', () => ({
  useMe: () => ({ isSuccess: true, data: { userId: 'coach-a' } }),
  useClientDetail: () => ({ data: undefined, isError: false, refetch: jest.fn() }),
}));

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};
const ui = (node: ReactNode, pathname = '/') =>
  render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
        <PathnameProvider pathname={pathname}>{node}</PathnameProvider>
      </TamaguiProvider>
    </SafeAreaProvider>,
  );

type Node = ReturnType<typeof screen.getByText>;
type Style = Record<string, unknown>;
const styleOf = (node: Node): Style => (StyleSheet.flatten(node.props.style) ?? {}) as Style;
/** The nearest host view above a node whose style passes `has`. */
const hostUp = (node: Node, has: (style: Style) => boolean) => {
  let at = node.parent;
  while (at && !(typeof at.type === 'string' && has(styleOf(at)))) at = at.parent;
  if (!at) throw new Error('no matching host view');
  return at;
};
type Tree = { type?: unknown; props?: Record<string, unknown>; children?: unknown[] };
const walk = (node: Tree): Tree[] => [
  node,
  ...(node.children ?? []).flatMap((child) =>
    typeof child === 'object' && child !== null ? walk(child as Tree) : [],
  ),
];
const hosts = (role: string) =>
  walk(screen.root as unknown as Tree).filter(
    (n) => typeof n.type === 'string' && n.props?.role === role,
  ) as unknown as Node[];
/** A RowGroup item's hairline: an absolute host view 1 px tall inside it. */
const lineIn = (item: Node) =>
  walk(item as unknown as Tree).find((n) => {
    const style = typeof n.type === 'string' ? styleOf(n as unknown as Node) : {};
    return style.position === 'absolute' && style.height === 1;
  }) as unknown as Node | undefined;
const groupRow = (n: number) => (
  <QueueRow
    key={`c${n}`}
    clientId={`c${n}`}
    name={`Demo client ${n}`}
    reason="Due"
    onPress={jest.fn()}
  />
);
const widenRow = async () => {
  let frame = screen.getByRole('link').parent;
  while (frame && frame.props.onLayout === undefined) frame = frame.parent;
  if (!frame) throw new Error('no row frame');
  await fireEvent(frame, 'layout', { nativeEvent: { layout: { width: 800, height: 64 } } });
};

describe('RowGroup on native (F5e requirement 4)', () => {
  it('is a list named by its label, with a hairline above every row but the first', async () => {
    const view = await ui(
      <RowGroup label="Due today, 3 clients">{[1, 2, 3].map(groupRow)}</RowGroup>,
    );
    const [list] = hosts('list');
    if (!list) throw new Error('no list');
    expect(list.props['aria-label']).toBe('Due today, 3 clients');
    // Two layers (O120): the face draws Card's shadow and must not clip it, as iOS would with overflow hidden.
    const radius = (s: Style) => s.borderRadius ?? s.borderTopLeftRadius;
    const card = styleOf(hostUp(list, (s) => s.shadowColor !== undefined));
    expect(radius(card)).toBe(14);
    expect(card.padding ?? card.paddingTop ?? 0).toBe(0);
    expect(card.overflow).toBeUndefined();
    // The list inside clips the rows at radius 13, 14 less the 1 px border, so the corners meet.
    expect(styleOf(list).overflow).toBe('hidden');
    expect(radius(styleOf(list))).toBe(13);
    const lines = () => hosts('listitem').map((item) => (lineIn(item) ? 1 : 0));
    expect(lines()).toEqual([0, 1, 1]);
    // Round 7b: the hairline is an absolute 1 px line in the card's own border token, border.subtle, over
    // the row's top, so no row carries a border and every row lays out the same, first or not.
    for (const item of hosts('listitem')) expect(styleOf(item).borderTopWidth).toBeUndefined();
    // Round 7c: every item is opaque in the card's colour, so when a row grows (it takes its new height at
    // once) the rows below, drawn later, cover its new content until they have slid down.
    for (const item of hosts('listitem')) {
      expect(styleOf(item).backgroundColor).toBe(card.backgroundColor);
    }
    const [, second] = hosts('listitem');
    const line = second && lineIn(second);
    if (!line) throw new Error('no hairline on the second row');
    expect(styleOf(line)).toMatchObject({ top: 0, start: 0, end: 0 });
    expect(styleOf(line).backgroundColor).toBe(card.borderTopColor ?? card.borderColor);
    // The first row leaves: the new first row drops its line.
    await view.rerender(
      <SafeAreaProvider initialMetrics={METRICS}>
        <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
          <PathnameProvider pathname="/">
            <RowGroup label="Due today, 2 clients">{[2, 3].map(groupRow)}</RowGroup>
          </PathnameProvider>
        </TamaguiProvider>
      </SafeAreaProvider>,
    );
    expect(lines()).toEqual([0, 1]);
  });

  it('keeps a leaving row, its hairline inside its motion, until the fast fade has played (round 7)', async () => {
    jest.useFakeTimers();
    const onExited = jest.fn();
    await ui(
      <RowGroup label="Due today, 2 clients">
        {[1, 2].map((n) => (
          <ListRowMotion key={`c${n}`} leaving={n === 1} onExited={onExited}>
            {groupRow(n)}
          </ListRowMotion>
        ))}
      </RowGroup>,
    );
    expect(hosts('listitem').map((item) => (lineIn(item) ? 1 : 0))).toEqual([0, 1]);
    await act(() => jest.advanceTimersByTime(139));
    expect(screen.getByText('Demo client 1')).toBeTruthy();
    expect(onExited).not.toHaveBeenCalled();
    await act(() => jest.advanceTimersByTime(1));
    expect(onExited).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });
});

describe('the kit conformance fixes on native (F5e round 5)', () => {
  it('draws the name in the headline role (K1) and the wide reason in the body role (K2)', async () => {
    await ui(groupRow(4));
    expect(styleOf(screen.getByText('Demo client 4')).fontSize).toBe(
      TYPE_ROLE_STYLES.headline.fontSize,
    );
    await widenRow();
    expect(styleOf(screen.getByText('Due')).fontSize).toBe(TYPE_ROLE_STYLES.body.fontSize);
  });

  it("keeps 3 px between a wide row's name and its reason: Today's 24 px line pitch (S02 re-shoot, item 12)", async () => {
    await ui(groupRow(5));
    await widenRow();
    // The nearest view with a gap above the reason is the text column, not the row's 12 px frame.
    const column = hostUp(screen.getByText('Due'), (style) => style.gap !== undefined);
    expect(styleOf(column).gap).toBe(3);
    expect(styleOf(column).flexDirection).toBe('column');
  });

  it('gives the action the small density in a wide row and md on a narrow lead row (K3)', async () => {
    await ui(
      <QueueRow
        clientId="c6"
        name="Demo client 6"
        reason="Check-in due today"
        emphasis="lead"
        action={(density) => <Text>{`Log check-in ${density}`}</Text>}
        onPress={jest.fn()}
      />,
    );
    expect(screen.getByText('Log check-in md')).toBeOnTheScreen();
    await widenRow();
    expect(screen.getByText('Log check-in sm')).toBeOnTheScreen();
  });

  it('keeps 12 pt between the narrow name and its chevron (K4)', async () => {
    await ui(groupRow(7));
    const line = hostUp(
      screen.getByText('Demo client 7'),
      (s) => s.gap !== undefined || s.columnGap !== undefined,
    );
    const style = styleOf(line);
    expect(style.columnGap ?? style.gap).toBe(12);
  });

  describe('on a phone', () => {
    const saved = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
    const IPHONE = { width: 390, height: 844, scale: 3, fontScale: 1 };
    beforeEach(() => Dimensions.set({ window: IPHONE, screen: IPHONE }));
    afterEach(() => act(() => Dimensions.set(saved)));

    it("puts the banner's text-link button under the text, in the text's column (K6)", async () => {
      const onPress = jest.fn();
      const offline = "Showing Today as of 9:41 am. It updates when you're back online.";
      await ui(
        <AlertBanner tone="info" title="You're offline" action={{ label: 'Try again', onPress }}>
          {offline}
        </AlertBanner>,
      );
      // A button, not a link: it acts in place (Phase 2's ruling).
      expect(screen.getByRole('button', { name: 'Try again' })).toBeOnTheScreen();
      expect(screen.queryByRole('link')).toBeNull();
      const label = screen.getByText('Try again');
      expect(styleOf(label).textDecorationLine).toBe('underline');
      // No line clamp: on web it clips the 3 px-offset underline (B1).
      expect(label.props.numberOfLines).toBeUndefined();
      // The two-line body stays in the column beside the icon: a zero basis, not the legacy automatic one (B2).
      const column = styleOf(
        hostUp(screen.getByText(offline), (s) => s.flexGrow !== undefined || s.flex !== undefined),
      );
      expect(column).toMatchObject({ flexGrow: 1, flexBasis: 0, minWidth: 0 });
      const slot = styleOf(hostUp(label, (s) => s.paddingStart !== undefined));
      expect(slot.width).toBe('100%');
      expect(slot.paddingStart).toBe(30);
      expect(styleOf(hostUp(label, (s) => s.minHeight !== undefined)).minHeight).toBe(44);
      await fireEvent.press(label);
      expect(onPress).toHaveBeenCalledTimes(1);
    });
  });

  it('draws the empty hint at body size, and the title role a screen passes (K7)', async () => {
    await ui(
      <EmptyState title="All clear" hint="No check-ins need you right now." titleRole="title" />,
    );
    expect(styleOf(screen.getByText('All clear')).fontSize).toBe(TYPE_ROLE_STYLES.title.fontSize);
    expect(styleOf(screen.getByText('No check-ins need you right now.')).fontSize).toBe(
      TYPE_ROLE_STYLES.body.fontSize,
    );
    await ui(<EmptyState title="No alerts" />);
    expect(styleOf(screen.getByText('No alerts')).fontSize).toBe(
      TYPE_ROLE_STYLES.headline.fontSize,
    );
  });

  it("leaves a press on an unselected segment's label to the segment (S02 on the iPhone)", async () => {
    const onChange = jest.fn();
    await ui(
      <SegmentedControl
        options={[
          { value: 'mine', label: 'Mine' },
          { value: 'all', label: 'All coaches' },
        ]}
        value="mine"
        onChange={onChange}
        ariaLabel="Clients shown"
      />,
    );
    // The control also draws each label off screen to measure it; the last match is the segment's own.
    const label = screen.getAllByText('All coaches').at(-1);
    if (!label) throw new Error('the control drew no "All coaches" label');
    // On the iPhone a label with a hover clause took the touch as its own and the segment never heard it.
    // The label carries no touch handler of its own, so the press is the segment's.
    const handlers = Object.keys(label.props as object).filter((prop) =>
      /^on(Press|Responder|StartShouldSet|MoveShouldSet)/.test(prop),
    );
    expect(handlers).toEqual([]);
    await fireEvent.press(label);
    expect(onChange).toHaveBeenCalledWith('all');
  });
});

describe('the wide queue row (F5e)', () => {
  const REASON = 'Check-in due today';
  const row = (props: Partial<ComponentProps<typeof QueueRow>>) =>
    ui(
      <QueueRow
        clientId="c3"
        name="Demo client 3"
        reason={REASON}
        onPress={jest.fn()}
        {...props}
      />,
    );
  const widen = async () => {
    const link = screen.getByRole('link');
    let frame = link.parent;
    while (frame && frame.props.onLayout === undefined) frame = frame.parent;
    if (!frame) throw new Error('no row frame');
    await fireEvent(frame, 'layout', { nativeEvent: { layout: { width: 800, height: 64 } } });
  };

  it("leads the reason with another coach's name, and names the row with it", async () => {
    await row({ coach: 'Demo coach 3' });
    await widen();
    expect(screen.getByText(`Demo coach 3 · ${REASON}`)).toBeOnTheScreen();
    expect(
      screen.getByRole('link', { name: `Demo client 3, Demo coach 3 · ${REASON}` }),
    ).toBeOnTheScreen();
  });

  it('says "You" for the viewer\'s own clients', async () => {
    await row({ coach: 'you' });
    await widen();
    expect(screen.getByText(`You · ${REASON}`)).toBeOnTheScreen();
  });

  it('keeps the plain reason with no coach', async () => {
    await row({});
    await widen();
    expect(screen.getByText(REASON)).toBeOnTheScreen();
    expect(screen.queryByText(/ · /)).toBeNull();
  });

  it('forwards its ref to the pressable row, the element a screen moves focus to', async () => {
    const ref = createRef<TamaguiElement>();
    await row({ ref });
    // The ref's view is the one the role query finds: focusable, a link, named as the row.
    const target = ref.current as unknown as { focus?: unknown; props?: Record<string, unknown> };
    const link = screen.getByRole('link', { name: 'Demo client 3' });
    expect(typeof target.focus).toBe('function');
    expect(target.props?.accessible).toBe(true);
    expect(target.props?.['aria-label'] ?? target.props?.accessibilityLabel).toBe('Demo client 3');
    expect(link.props.onPress ?? link.props.onClick).toBeDefined();
  });
});

// Sized as the navigator's getDefaultHeaderHeight sizes its bar, so a drift from it shows here.
describe('where the collapsed native bar ends (F5e)', () => {
  const saved = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
  const device = (width: number, height: number) => {
    const size = { width, height, scale: 3, fontScale: 1 };
    Dimensions.set({ window: size, screen: size });
  };
  afterEach(() => Dimensions.set(saved));

  it('ends 44 pt below the status bar on a standard iPhone', () => {
    device(390, 844);
    expect(collapsedBarBottom(47, false)).toBe(47 + 44);
  });

  it('starts the bar about 5 pt above the safe area under a Dynamic Island', () => {
    device(393, 852);
    expect(collapsedBarBottom(59, false)).toBeCloseTo(59 - (5 + 1 / 3) + 44);
  });

  it('is 50 pt on an iPad, upright or turned', () => {
    device(820, 1180);
    expect(collapsedBarBottom(24, false)).toBe(24 + 50);
    device(1180, 820);
    expect(collapsedBarBottom(24, true)).toBe(24 + 50);
  });

  it('is 32 pt on an iPhone in landscape', () => {
    device(844, 390);
    expect(collapsedBarBottom(0, true)).toBe(32);
  });
});

describe("AppScreen's refresh control and pinned header (F5e)", () => {
  // The screen's own scroll view, the host element that carries both props.
  const scrollProps = () => {
    let node = screen.getByText('Queue').parent;
    while (node && node.type !== 'RCTScrollView') node = node.parent;
    if (!node) throw new Error('no scroll view');
    return node.props as {
      stickyHeaderIndices?: number[];
      StickyHeaderComponent?: ScrollViewProps['StickyHeaderComponent'];
      refreshControl?: ReactElement<ComponentProps<typeof RefreshControl>>;
    };
  };

  it('draws neither when the screen passes neither', async () => {
    await ui(
      <AppScreen>
        <Text>Queue</Text>
      </AppScreen>,
    );
    expect(scrollProps().refreshControl).toBeUndefined();
    expect(scrollProps().stickyHeaderIndices).toBeUndefined();
  });

  it('draws the system refresh control and pins the header first in the scroll content', async () => {
    const onRefresh = jest.fn();
    await ui(
      <AppScreen onRefresh={onRefresh} refreshing pinnedHeader={<Text>Chips</Text>}>
        <Text>Queue</Text>
      </AppScreen>,
    );
    const control = scrollProps().refreshControl;
    expect(control?.type).toBe(RefreshControl);
    expect(control?.props.refreshing).toBe(true);
    void control?.props.onRefresh?.();
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(scrollProps().stickyHeaderIndices).toEqual([0]);
    expect(screen.getByText('Chips')).toBeOnTheScreen();
  });

  it("pins the header second on a task screen, after the client's line", async () => {
    await ui(
      <AppScreen pinnedHeader={<Text>Chips</Text>}>
        <Text>Queue</Text>
      </AppScreen>,
      '/clients/c1/check-in',
    );
    expect(scrollProps().stickyHeaderIndices).toEqual([1]);
  });

  // The scroll content's own children, in order: what `stickyHeaderIndices` counts.
  const scrollChildren = () => {
    let node = screen.getByText('Queue').parent;
    while (node && node.type !== 'RCTScrollView') node = node.parent;
    const content = node?.children[0];
    if (!content || typeof content === 'string') throw new Error('no scroll content');
    return content.children.map((child) => JSON.stringify(child));
  };

  it('draws `beforePinned` above the header and pins the header after it (S02 mock, phones at rest)', async () => {
    await ui(
      <AppScreen pinnedHeader={<Text>Chips</Text>} beforePinned={<Text>Scope switch</Text>}>
        <Text>Queue</Text>
      </AppScreen>,
    );
    const rows = scrollChildren();
    expect(rows).toHaveLength(3);
    expect(rows[0]).toContain('Scope switch');
    expect(rows[1]).toContain('Chips');
    expect(rows[1]).not.toContain('Scope switch');
    expect(rows[2]).toContain('Queue');
    expect(scrollProps().stickyHeaderIndices).toEqual([1]);
  });

  // The header's glass layer: the absolute host view behind the chips. Hidden means opacity 0.
  const glassLayer = () => {
    const layer = hostUp(screen.getByText('Chips'), () => true).children.find(
      (child) => typeof child !== 'string' && styleOf(child).position === 'absolute',
    );
    if (!layer || typeof layer === 'string') throw new Error('no glass layer');
    return styleOf(layer);
  };
  const glassHidden = () => glassLayer().opacity === 0;

  it('reaches the glass 1 pt up behind the bar, so a sub-point miss of the bar shows no page', async () => {
    await ui(
      <AppScreen pinnedHeader={<Text>Chips</Text>}>
        <Text>Queue</Text>
      </AppScreen>,
    );
    // The other three edges stay on the header's own box.
    expect(glassLayer()).toMatchObject({ top: -1, bottom: 0, left: 0, right: 0 });
    expect(glassHidden()).toBe(false);
  });

  it('draws the glass only once the header reaches the bar, when `beforePinned` is above it', async () => {
    await ui(
      <AppScreen pinnedHeader={<Text>Chips</Text>} beforePinned={<Text>Scope switch</Text>}>
        <Text>Queue</Text>
      </AppScreen>,
    );
    let scroll = screen.getByText('Queue').parent;
    while (scroll && scroll.type !== 'RCTScrollView') scroll = scroll.parent;
    if (!scroll) throw new Error('no scroll view');
    const scrollTo = (y: number) =>
      fireEvent.scroll(scroll, { nativeEvent: { contentOffset: { x: 0, y } } });
    // An opaque bar ends above the scroll view (overlap 0), and `beforePinned` is 120 pt tall.
    await fireEvent(scroll, 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 700 } },
      currentTarget: { measureInWindow: (done: (x: number, y: number) => void) => done(0, 200) },
    });
    await fireEvent(
      hostUp(screen.getByText('Scope switch'), () => true),
      'layout',
      { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 120 } } },
    );
    // At rest, before any scroll event.
    expect(glassHidden()).toBe(true);
    await scrollTo(0);
    expect(glassHidden()).toBe(true);
    await scrollTo(119);
    expect(glassHidden()).toBe(true);
    await scrollTo(120);
    expect(glassHidden()).toBe(false);
    await scrollTo(40);
    expect(glassHidden()).toBe(true);
  });

  it('counts the bar that overlaps the scroll view: the header is stuck that much sooner', async () => {
    await ui(
      <AppScreen pinnedHeader={<Text>Chips</Text>} beforePinned={<Text>Scope switch</Text>}>
        <Text>Queue</Text>
      </AppScreen>,
    );
    let scroll = screen.getByText('Queue').parent;
    while (scroll && scroll.type !== 'RCTScrollView') scroll = scroll.parent;
    if (!scroll) throw new Error('no scroll view');
    // A large title's bar: the scroll view starts at the window's top, so the bar reaches 60 pt into it.
    await fireEvent(scroll, 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 700 } },
      currentTarget: { measureInWindow: (done: (x: number, y: number) => void) => done(0, -60) },
    });
    await fireEvent(
      hostUp(screen.getByText('Scope switch'), () => true),
      'layout',
      { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 300 } } },
    );
    const overlap = collapsedBarBottom(METRICS.insets.top, false) + 60;
    await fireEvent.scroll(scroll, {
      nativeEvent: { contentOffset: { x: 0, y: 300 - overlap - 1 } },
    });
    expect(glassHidden()).toBe(true);
    await fireEvent.scroll(scroll, { nativeEvent: { contentOffset: { x: 0, y: 300 - overlap } } });
    expect(glassHidden()).toBe(false);
  });

  it("pins the header third on a task screen, after the client's line and `beforePinned`", async () => {
    await ui(
      <AppScreen pinnedHeader={<Text>Chips</Text>} beforePinned={<Text>Scope switch</Text>}>
        <Text>Queue</Text>
      </AppScreen>,
      '/clients/c1/check-in',
    );
    const rows = scrollChildren();
    expect(rows).toHaveLength(4);
    expect(rows[1]).toContain('Scope switch');
    expect(rows[2]).toContain('Chips');
    expect(scrollProps().stickyHeaderIndices).toEqual([2]);
  });

  it('counts one child for the client line and one for `beforePinned`, and none without them', () => {
    expect(pinnedStickyIndex(false, false)).toBe(0);
    expect(pinnedStickyIndex(true, false)).toBe(1);
    expect(pinnedStickyIndex(false, true)).toBe(1);
    expect(pinnedStickyIndex(true, true)).toBe(2);
  });

  it('draws the same scroll content as before when no `beforePinned` is passed', async () => {
    await ui(
      <AppScreen pinnedHeader={<Text>Chips</Text>}>
        <Text>Queue</Text>
      </AppScreen>,
    );
    const rows = scrollChildren();
    expect(rows).toHaveLength(2);
    expect(rows[0]).toContain('Chips');
    expect(scrollProps().stickyHeaderIndices).toEqual([0]);
    // Stuck from the start: the glass is drawn, and nothing listens to the scroll.
    expect(glassHidden()).toBe(false);
    expect((scrollProps() as { onScroll?: unknown }).onScroll).toBeUndefined();
    // Native pins at every width, so the header keeps its own padding (4, 16 and 12 pt).
    // In px: the numeric space tokens gave 2, 18 and 13.
    expect(pinnedSlotPadding(false)).toEqual({
      paddingTop: 4,
      paddingBottom: 12,
      paddingHorizontal: '16px md:8',
    });
    // `beforePinned` keeps the Screen's top padding under the native title, with the same 16 pt gutters.
    expect(beforePinnedPadding(false)).toEqual({ paddingTop: '5', paddingHorizontal: '16px md:8' });
  });

  it('adds no padding of its own on web from 744 px, where the header is not pinned', () => {
    expect(pinnedSlotPadding(true)).toEqual({
      paddingTop: '4px tablet:0px desktop:0px',
      paddingBottom: '12px tablet:0px desktop:0px',
      paddingHorizontal: '16px tablet:0px desktop:0px',
    });
    // The two ranges meet at 744 px and leave no width uncovered above it.
    expect(tamaguiConfig.media.tablet.minWidth).toBe(744);
    expect(tamaguiConfig.media.desktop.minWidth - tamaguiConfig.media.tablet.maxWidth).toBeLessThan(
      0.05,
    );
  });

  describe('under a native bar, on an iPhone', () => {
    const IPHONE = { width: 390, height: 844, scale: 3, fontScale: 1 };
    // The collapsed bar ends 44 pt below the 47 pt status bar (METRICS).
    const BAR_BOTTOM = 47 + 44;
    const saved = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
    beforeEach(() => Dimensions.set({ window: IPHONE, screen: IPHONE }));
    // The screens are still mounted here (the library unmounts them after this), so they re-render.
    afterEach(() => act(() => Dimensions.set(saved)));

    // Wraps a header laid out first in the content in the screen's sticky header; returns its shift at a
    // scroll offset (the native contentOffset.y, negative while the bar's inset shows above the content).
    const pinned = async () => {
      const Sticky = scrollProps().StickyHeaderComponent;
      if (Sticky === undefined) throw new Error('the scroll view passes no sticky header');
      const scroll = new Animated.Value(0);
      await render(
        <Sticky
          scrollAnimatedValue={scroll}
          onLayout={jest.fn()}
          nextHeaderLayoutY={undefined}
          inverted={false}
          scrollViewHeight={0}
        >
          <Text>Pinned chips</Text>
        </Sticky>,
      );
      let frame = screen.getByText('Pinned chips').parent;
      while (frame && frame.props.onLayout === undefined) frame = frame.parent;
      if (!frame) throw new Error('no sticky frame');
      const header = frame;
      await fireEvent(header, 'layout', {
        nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 44 } },
      });
      return async (offsetY: number) => {
        await act(() => scroll.setValue(offsetY));
        const style = StyleSheet.flatten(header.props.style) as {
          transform?: { translateY?: number }[];
        };
        return style.transform?.[0]?.translateY;
      };
    };

    it("sticks under the collapsed bar of a large title, not behind it at the scroll view's top", async () => {
      await ui(
        <AppScreen pinnedHeader={<Text>Chips</Text>}>
          <Text>Queue</Text>
        </AppScreen>,
      );
      const shiftAt = await pinned();
      // The large title open: the header sits in the content, under the title.
      expect(await shiftAt(-BAR_BOTTOM - 52)).toBe(0);
      expect(await shiftAt(-BAR_BOTTOM)).toBe(0);
      // Scrolled on past the collapsed bar: the header holds its place right under it.
      expect(await shiftAt(-BAR_BOTTOM + 120)).toBe(120);
    });

    it('sticks at its own top edge when an opaque bar ends above the scroll view', async () => {
      await ui(
        <AppScreen pinnedHeader={<Text>Chips</Text>}>
          <Text>Queue</Text>
        </AppScreen>,
      );
      let node = screen.getByText('Queue').parent;
      while (node && node.type !== 'RCTScrollView') node = node.parent;
      if (!node) throw new Error('no scroll view');
      await fireEvent(node, 'layout', {
        nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 700 } },
        currentTarget: {
          measureInWindow: (done: (x: number, y: number) => void) => done(0, BAR_BOTTOM),
        },
      });
      const shiftAt = await pinned();
      expect(await shiftAt(0)).toBe(0);
      expect(await shiftAt(120)).toBe(120);
    });
  });
});

// Its own describe, so it merges beside the other open PRs on this file.
describe("the selected segment's raise by mode (S02 round 3, item 28)", () => {
  const selected = async (theme: 'light' | 'dark') => {
    await render(
      <TamaguiProvider config={tamaguiConfig} defaultTheme={theme}>
        <SegmentedControl
          options={[
            { value: 'mine', label: 'Mine' },
            { value: 'all', label: 'All coaches' },
          ]}
          value="mine"
          onChange={jest.fn()}
          ariaLabel="Clients shown"
        />
      </TamaguiProvider>,
    );
    const on = hosts('radio').find((node) => node.props['aria-checked'] === true);
    if (!on) throw new Error('no selected segment');
    return styleOf(on);
  };
  const ring = (style: Style) => style.borderColor ?? style.borderTopColor;

  it('draws the ring and the light card shadow in light', async () => {
    const style = await selected('light');
    expect(style.borderWidth ?? style.borderTopWidth).toBe(1);
    expect(ring(style)).not.toBe('transparent');
    expect(style.shadowRadius).toBe(2);
    expect(style.shadowOffset).toEqual({ width: 0, height: 1 });
  });

  it('keeps the 1 px ring in dark and draws no shadow, the approved text (O66)', async () => {
    const style = await selected('dark');
    expect(style.borderWidth ?? style.borderTopWidth).toBe(1);
    expect(ring(style)).toEqual(expect.any(String));
    expect(ring(style)).not.toBe('transparent');
    expect(style.shadowColor).toBeUndefined();
    expect(style.shadowRadius).toBeUndefined();
  });
});
