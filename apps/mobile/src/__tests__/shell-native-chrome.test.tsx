import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement, ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PortalProvider, Text } from 'tamagui';
import { TodayGroupHeading } from '@gymos/app/features/home/today-group-heading';
import { TodaySkeleton } from '@gymos/app/features/home/today-skeleton';
import type * as SkeletonRow from '@gymos/app/features/home/today-skeleton-row';
import { TodayTopLine } from '@gymos/app/features/home/today-top-line';
import { ScreenPath } from '@gymos/app/features/shell/screen-path';
import { TaskCloseButton } from '@gymos/app/features/shell/task-close-button';
import { useUnsavedEdits } from '@gymos/app/features/shell/unsaved-edits';
import { tamaguiConfig, TamaguiProvider } from '@gymos/ui';
import AccountStack from '../../app/(coach)/(account)/_layout';
import ClientsStack from '../../app/(coach)/(clients)/_layout';
import InboxStack from '../../app/(coach)/(inbox)/_layout';
import TodayStack from '../../app/(coach)/(today)/_layout';
import ToolsStack from '../../app/(coach)/(tools)/_layout';
import { PanelScreenLayout } from '../coach-shell/panel-screen-layout';

/**
 * F6 fix round 1, the native chrome jest can reach: each tab stack's own route and bar material, and Close's ask
 * branch on a task screen (N4, N8). The header bell (B1) and Android's tab icons (N2) went with the system tab
 * bar when the Glass Deck shell replaced it (native S1, O409).
 */

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const mockPush = jest.fn();
let mockPath = '/notifications';
type ScreenProps = { name: string; options?: { headerShown?: boolean } };
const mockThemes: { colors: Record<string, string> }[] = [];
const mockScreens: ScreenProps[] = [];
const mockStacks: {
  screenLayout?: unknown;
  screenOptions?: (args: { route: { name: string } }) => object;
}[] = [];
jest.mock('expo-router', () => {
  const Stack = (props: { screenLayout?: unknown; children: ReactNode }) => {
    mockStacks.push(props);
    return props.children;
  };
  Stack.Screen = (props: ScreenProps) => {
    mockScreens.push(props);
    return null;
  };
  const ThemeProvider = (props: {
    value: { colors: Record<string, string> };
    children: ReactNode;
  }) => {
    mockThemes.push(props.value);
    return props.children;
  };
  return {
    router: {
      push: (href: string) => {
        mockPush(href);
      },
    },
    Stack,
    ThemeProvider,
    usePathname: () => mockPath,
    useTheme: () => ({ dark: true, colors: { background: '#0b0e17', card: '#151a26' } }),
  };
});

jest.mock('@gymos/platform', () => ({
  ...jest.requireActual<object>('@gymos/platform'),
  storage: { getItem: () => null, setItem: () => undefined, removeItem: () => undefined },
}));

jest.mock('@gymos/app/api', () => ({
  useMe: () => ({ data: { userId: 'coach-a' } }),
  usePulse: () => ({ isError: false, data: { pulse: { unreadCount: 3 } } }),
}));

const mockBack = jest.fn();
jest.mock('@gymos/app/lib/use-back-navigation', () => ({ useBackOr: () => mockBack }));
// Close's exit hook asks Solito for its router, which needs a navigator this render doesn't have.
jest.mock('solito/navigation', () => ({
  ...jest.requireActual<object>('solito/navigation'),
  useRouter: () => ({ push: mockPush }),
}));

// Old stacks stand on the canvas panel, which reads the bottom safe area (O409).
const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const Providers = ({ children }: { children: ReactNode }) => (
  <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
    <PortalProvider shouldAddRootHost>{children}</PortalProvider>
  </TamaguiProvider>
);

beforeEach(() => {
  mockBack.mockClear();
  mockPush.mockClear();
});

describe('every tab stack gives each screen its own route (N7)', () => {
  // A background screen reading the focused URL would draw a task's client line under the sheet.
  it.each([
    ['Today', TodayStack, ScreenPath],
    ['Inbox', InboxStack, ScreenPath],
    ['Tools', ToolsStack, PanelScreenLayout],
    ['Account', AccountStack, ScreenPath],
  ])('%s', async (_tab, TabStack, layout) => {
    mockStacks.length = 0;
    await render(
      <SafeAreaProvider initialMetrics={METRICS}>
        <Providers>
          <TabStack />
        </Providers>
      </SafeAreaProvider>,
    );
    expect(mockStacks[0]?.screenLayout).toBe(layout);
  });
});

describe('old screens stand on their own canvas panel above the dock (9.33 "On native", O409)', () => {
  const panelOf = async (route: { name: string; params?: object }) => {
    await render(
      <SafeAreaProvider initialMetrics={METRICS}>
        <Providers>
          <PanelScreenLayout route={route}>
            <Text>screen</Text>
          </PanelScreenLayout>
        </Providers>
      </SafeAreaProvider>,
    );
    return screen.getByTestId('canvas-panel');
  };

  it.each([
    ['the client hub', { name: 'clients/[clientId]/index', params: { clientId: 'c1' } }],
    ['Tools', { name: 'tools/index' }],
  ])('%s ends 84 plus the bottom safe area above the bottom', async (_name, route) => {
    expect(await panelOf(route)).toHaveStyle({ top: 0, bottom: 84 + 34 });
  });

  it('runs to the bottom edge on a task screen, which has no dock under it', async () => {
    expect(
      await panelOf({ name: 'clients/[clientId]/plan', params: { clientId: 'c1' } }),
    ).toHaveStyle({ top: 0, bottom: 0 });
  });

  // R1: a task opening on top (a sheet, or the plan editor pushed) moves the focused URL, not this screen's.
  it("keeps a screen's panel when another screen's task is the focused URL", async () => {
    mockPath = '/clients/c1/plan';
    try {
      expect(
        await panelOf({ name: 'clients/[clientId]/index', params: { clientId: 'c1' } }),
      ).toHaveStyle({ top: 0, bottom: 84 + 34 });
    } finally {
      mockPath = '/notifications';
    }
  });
});

describe('every panelled stack clears the native stack background (O421)', () => {
  // Opaque, it would hide the tab's sky around each screen's own panel.
  it.each([
    ['Clients', ClientsStack],
    ['Inbox', InboxStack],
    ['Tools', ToolsStack],
    ['Account', AccountStack],
  ])('%s', async (_tab, TabStack) => {
    mockThemes.length = 0;
    await render(
      <SafeAreaProvider initialMetrics={METRICS}>
        <Providers>
          <TabStack />
        </Providers>
      </SafeAreaProvider>,
    );
    expect(mockThemes.at(-1)?.colors.background).toBe('transparent');
  });
});

describe("every tab stack's collapsed bar draws the system material (fix round 3)", () => {
  // Without it the bar stays clear once the large title collapses, and content shows under it.
  it.each([
    ['Clients', ClientsStack, 'clients/index'],
    ['Tools', ToolsStack, 'tools/index'],
  ])('%s', async (_tab, TabStack, root) => {
    mockStacks.length = 0;
    await render(
      <SafeAreaProvider initialMetrics={METRICS}>
        <Providers>
          <TabStack />
        </Providers>
      </SafeAreaProvider>,
    );
    expect(mockStacks[0]?.screenOptions?.({ route: { name: root } })).toMatchObject({
      headerBlurEffect: 'systemChromeMaterial',
    });
  });
});

// Native I2: the Inbox is a Glass Deck screen on its tab's sky (O409, O421), with no bar and no back button (O420).
describe('the Inbox on the phone (I2)', () => {
  it('shows no bar and paints no canvas over the sky', async () => {
    mockScreens.length = 0;
    mockThemes.length = 0;
    await render(
      <Providers>
        <InboxStack />
      </Providers>,
    );
    expect(mockScreens.find((s) => s.name === 'notifications/index')?.options?.headerShown).toBe(
      false,
    );
    expect(mockThemes.at(-1)?.colors.background).toBe('transparent');
  });
});

// S02 fix round 6 (the iPhone trace, items 4, 5 and 6). Each fails at 204af43, by reading. Jest has no
// Yoga and no UIKit: the row's real height and the bar's material are the device turn's to prove.
describe('Today on the phone (S02 fix round 6)', () => {
  // Native S1 (O409): Today stands on its tab's sky (O421). The native stack paints the theme's background behind
  // each screen, so Today's stack clears it, and the screen shows no bar.
  it('shows no bar and paints no canvas over the sky', async () => {
    mockScreens.length = 0;
    mockThemes.length = 0;
    await render(
      <Providers>
        <TodayStack />
      </Providers>,
    );
    expect(mockScreens.find((s) => s.name === 'index')?.options?.headerShown).toBe(false);
    expect(mockThemes.at(-1)?.colors).toEqual({ background: 'transparent', card: '#151a26' });
  });

  // Item 4. 204af43 put the 44 pt action in the baseline row with -11 margins; the row measured 34.67 pt.
  it("a heading's action sits in a 22 pt box, out of the row's baseline group", async () => {
    await render(
      <Providers>
        <TodayGroupHeading title="Overdue" count={3} action={<Text>Show all</Text>} />
      </Providers>,
    );
    const box = screen.getByTestId('today-heading-action');
    expect(StyleSheet.flatten(box.props.style as object)).toMatchObject({
      height: 22,
      alignSelf: 'center',
      alignItems: 'center',
    });
  });

  // Item 6. 204af43 drew the number at 16 pt with no family beside 17 pt words in the body face.
  it("the top line's number is the headline role: 17/22 in the body face", async () => {
    await render(
      <Providers>
        <TodayTopLine parts={[{ count: 7, words: 'check-ins overdue' }]} />
      </Providers>,
    );
    const styleOf = (text: string) =>
      StyleSheet.flatten(screen.getByText(text).props.style as object) as Record<string, unknown>;
    const number = styleOf('7');
    // Jest's window has a font scale of 2, and RollingNumber scales its glyphs by hand.
    expect(number).toMatchObject({ fontSize: 17 * 2, lineHeight: 22 * 2 });
    // The weight is in the face: Tamagui resolves $body at 600 to the 600 face's name.
    expect(number.fontFamily).toBeDefined();
    expect(number.fontFamily).toBe(styleOf('check-ins overdue').fontFamily);
  });
});

// S02 fix round 8 (Phase 2's rule: a skeleton's box is the loaded text's box on the same platform). 3892402
// set the name's box to 22 and the lead's reason box to 44 as literals: right on iOS, 2 and 4 pt short of
// Android's 24 pt headline and body lines. The Android case fails there, by reading.
describe("Today's phone skeleton row (S02 fix round 8)", () => {
  type Module = typeof SkeletonRow;
  // The row is a plain function of its props with no hooks, so its element tree can be read without a
  // renderer: a module loaded apart for Android has its own React, which the file's renderer can't draw.
  const boxHeights = (node: unknown, found: Record<string, unknown> = {}) => {
    if (Array.isArray(node)) node.forEach((child) => boxHeights(child, found));
    else if (typeof node === 'object' && node !== null && 'props' in node) {
      const props = node.props as {
        testID?: string;
        height?: unknown;
        flexBasis?: unknown;
        children?: unknown;
      };
      // The narrow row's boxes are fixed heights; the wide row's grow from a basis.
      if (props.testID) found[props.testID] = props.height ?? props.flexBasis;
      boxHeights(props.children, found);
    }
    return found;
  };
  const leadBoxes = (platform: 'ios' | 'android', wide = false) => {
    let found: Record<string, unknown> = {};
    // The type scale picks its platform once, when it loads: a fresh module set, with React Native's
    // platform chosen before the kit reads it.
    jest.isolateModules(() => {
      const { Platform } = jest.requireActual<{ Platform: { OS: string } }>('react-native');
      jest.replaceProperty(Platform, 'OS', platform);
      const { TodaySkeletonRow } = jest.requireActual<Module>(
        '@gymos/app/features/home/today-skeleton-row',
      );
      found = boxHeights(TodaySkeletonRow({ wide, lead: true }));
    });
    return found;
  };

  // Since round 12 each reason line is its own box (how many is the list's width, the test below), and
  // the action's box is the kit's `md` button height, as the kit holds it.
  const ACTION = '44px tablet:40px desktop:40px';

  it('iOS: one 22 pt headline line and 22 pt body lines, as before', () => {
    expect(leadBoxes('ios')).toEqual({
      'today-skeleton-name': 22,
      'today-skeleton-reason-line': 22,
      'today-skeleton-action': ACTION,
    });
  });

  it('Android: one 24 pt headline line and 24 pt body lines', () => {
    expect(leadBoxes('android')).toEqual({
      'today-skeleton-name': 24,
      'today-skeleton-reason-line': 24,
      'today-skeleton-action': ACTION,
    });
  });

  // Fix round 9: a tablet's list is wide, so the wide row draws on native too. 39571cf held its boxes at
  // the desktop's 22 and 20: the Android case fails there, by reading (and iOS's reason, 20 for 22).
  it('the wide row on iOS: a 22 pt headline line and one 22 pt body line', () => {
    expect(leadBoxes('ios', true)).toEqual({
      'today-skeleton-wide-name': 22,
      'today-skeleton-wide-reason': 22,
    });
  });

  it('the wide row on Android: a 24 pt headline line and one 24 pt body line', () => {
    expect(leadBoxes('android', true)).toEqual({
      'today-skeleton-wide-name': 24,
      'today-skeleton-wide-reason': 24,
    });
  });
});

// S02 fix round 9, item 1 (spec layout: rows switch on the list's own width, wide from 560 px). 39571cf
// drew the phone rows on native at every width: the tablet case fails there, by reading.
describe("Today's skeleton follows its row's own width (S02 fix round 9)", () => {
  const shapes = async (width: number | undefined) => {
    await render(<TodaySkeleton />, { wrapper: Providers });
    if (width !== undefined)
      await fireEvent(screen.getByTestId('today-skeleton-measure'), 'layout', {
        nativeEvent: { layout: { width } },
      });
    return {
      wide: screen.queryAllByTestId('today-skeleton-wide').length,
      narrow: screen.queryAllByTestId('today-skeleton-narrow').length,
      reasonLines: screen.queryAllByTestId('today-skeleton-reason-line').length,
    };
  };

  it('a tablet list, 820 pt: the wide rows, the lead then five', async () => {
    expect(await shapes(820)).toEqual({ wide: 6, narrow: 0, reasonLines: 0 });
  });

  it('a phone list, 358 pt: the phone rows, the lead then four, two reason lines', async () => {
    expect(await shapes(358)).toEqual({ wide: 0, narrow: 5, reasonLines: 2 });
  });

  it('before the first measure: the phone rows, as a loaded row', async () => {
    expect(await shapes(undefined)).toEqual({ wide: 0, narrow: 5, reasonLines: 2 });
  });

  // Fix round 14 (N5): a 0 width is a box that isn't laid out; without the guard it would turn a
  // tablet's wide rows back into a phone's.
  it('a layout event of width 0 leaves the shape as it was', async () => {
    expect(await shapes(820)).toEqual({ wide: 6, narrow: 0, reasonLines: 0 });
    await fireEvent(screen.getByTestId('today-skeleton-measure'), 'layout', {
      nativeEvent: { layout: { width: 0 } },
    });
    expect(screen.queryAllByTestId('today-skeleton-wide')).toHaveLength(6);
    expect(screen.queryAllByTestId('today-skeleton-narrow')).toHaveLength(0);
  });

  // Fix round 12, fix 2. e9b353f drew two reason lines on every narrow list: 22 pt taller than the loaded
  // lead where the reason fits one line. Fix round 14 (N1): 4d13785 used web's 363, measured at 15 px
  // type, for iOS's 17 pt body, so an iPhone 16 Pro's list (402 - 2 x 16 of gutter - 2 x 1 of card border
  // = 368 pt) drew one line where the loaded reason is likely two. The width scales with the type:
  // 363 x 17 / 15 = 411.4 pt on iOS (jest's platform). The 368 and 411 cases fail on 4d13785, by reading.
  it("iOS: an iPhone 16 Pro's list, 368 pt, has two reason lines; one from 411.4 pt", async () => {
    expect(await shapes(368)).toEqual({ wide: 0, narrow: 5, reasonLines: 2 });
    expect((await shapes(411)).reasonLines).toBe(2);
    expect(await shapes(412)).toEqual({ wide: 0, narrow: 5, reasonLines: 1 });
    expect((await shapes(559)).reasonLines).toBe(1);
  });

  // Android's body and headline are 16: 363 x 16 / 15 = 387.2, and the top line's 496.5 as measured. A
  // module set loaded apart for Android has its own React, which the file's renderer can't draw, so this
  // reads the thresholds the hook compares with. 4d13785 has neither export: it fails there, by reading.
  it('Android: two reason lines below 387.2 pt (368, 387), one from 388; the top line from 496.5', () => {
    let widths = { ONE_LINE_REASON_WIDTH: 0, ONE_LINE_TOP_LINE_WIDTH: 0 };
    jest.isolateModules(() => {
      const { Platform } = jest.requireActual<{ Platform: { OS: string } }>('react-native');
      jest.replaceProperty(Platform, 'OS', 'android');
      widths = jest.requireActual<typeof widths>('@gymos/app/features/home/today-skeleton-styles');
    });
    expect(widths.ONE_LINE_REASON_WIDTH).toBeCloseTo(387.2);
    expect(368 < widths.ONE_LINE_REASON_WIDTH && 387 < widths.ONE_LINE_REASON_WIDTH).toBe(true);
    expect(388 >= widths.ONE_LINE_REASON_WIDTH).toBe(true);
    expect(widths.ONE_LINE_TOP_LINE_WIDTH).toBe(496.5);
  });
});

// S02 fix round 13. 7e0cd5e drew the top line's skeleton by a prop of the slot (two bars in the phone's
// slot at every width): 22 pt taller than the loaded line where it fits one line, on a tablet. Now it
// measures its own box and is one line from 496.5 pt, a measured heuristic; the 497 case fails there.
describe("Today's top line and chips skeletons take the loaded boxes (S02 fix round 13)", () => {
  const bars = async (width: number | undefined) => {
    const { TodayTopLineSkeleton } = jest.requireActual<{
      TodayTopLineSkeleton: () => ReactElement;
    }>('@gymos/app/features/home/today-top-line-skeleton');
    await render(<TodayTopLineSkeleton />, { wrapper: Providers });
    // The bones are hidden from assistive tech, so the queries ask for hidden elements too.
    if (width !== undefined)
      await fireEvent(
        screen.getByTestId('today-top-line-skeleton', { includeHiddenElements: true }),
        'layout',
        { nativeEvent: { layout: { width } } },
      );
    return screen
      .getAllByTestId('today-top-line-skeleton-bar', { includeHiddenElements: true })
      .map((bar) => (StyleSheet.flatten(bar.props.style) as { height?: unknown }).height);
  };

  // Fix round 14 (N1): 496.5 was measured at web's 16 px headline; iOS's is 17 pt, so the box is one line
  // from 496.5 x 17 / 16 = 527.5 pt. The 497 and 527 cases fail on 4d13785 (one bar), by reading.
  it('the top line: two 22 pt lines on a phone and before the first measure, one from 527.5 pt of its box on iOS', async () => {
    expect(await bars(undefined)).toEqual([22, 22]);
    expect(await bars(358)).toEqual([22, 22]);
    expect(await bars(497)).toEqual([22, 22]);
    expect(await bars(527)).toEqual([22, 22]);
    expect(await bars(528)).toEqual([22]);
    expect(await bars(820)).toEqual([22]);
  });

  // 7e0cd5e drew five fixed bones, 108 to 132 pt, whatever the chips' widths. The pinned row doesn't wrap.
  it("the chips: a bone per chip at the fixture's widths", async () => {
    const { TodayChipsSkeleton } = jest.requireActual<{
      TodayChipsSkeleton: (props: { edge?: boolean }) => ReactElement;
    }>('@gymos/app/features/home/today-chips-skeleton');
    await render(<TodayChipsSkeleton edge />, { wrapper: Providers });
    expect(
      screen
        .getAllByTestId('today-chips-skeleton-bone', { includeHiddenElements: true })
        .map((bone) => (StyleSheet.flatten(bone.props.style) as { width?: unknown }).width),
      // Jest's window is 750 pt wide, so these are the widths from 744; a phone's are 108 to 144.1.
    ).toEqual([102.5, 112.5, 86.9, 136, 107.4]);
  });
});

const Dirty = () => {
  useUnsavedEdits(true);
  return null;
};

describe("a task screen's Close (N4, N8)", () => {
  it('closes at once without unsaved edits', async () => {
    await render(
      <Providers>
        <TaskCloseButton parentHref="/clients/c1" />
      </Providers>,
    );
    await fireEvent.press(screen.getByLabelText('Close'));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('asks first with unsaved edits, and only Discard closes', async () => {
    await render(
      <Providers>
        <Dirty />
        <TaskCloseButton parentHref="/clients/c1" />
      </Providers>,
    );
    // The task's Close comes first; the open dialog adds its own.
    const taskClose = () => {
      const [close] = screen.getAllByLabelText('Close');
      if (close === undefined) throw new Error('no Close button');
      return close;
    };
    await fireEvent.press(taskClose());
    expect(mockBack).not.toHaveBeenCalled();
    expect(screen.getByText('Discard your changes?')).toBeTruthy();
    await fireEvent.press(screen.getByText('Keep editing'));
    expect(mockBack).not.toHaveBeenCalled();

    await fireEvent.press(taskClose());
    await fireEvent.press(screen.getByText('Discard'));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });
});

describe('every tab draws its own sky (O421)', () => {
  // The tab controller's background has no documented prop, so no tab may leave it showing.
  it.each([
    ['Today', TodayStack],
    ['Clients', ClientsStack],
    ['Inbox', InboxStack],
    ['Tools', ToolsStack],
    ['Account', AccountStack],
  ])('%s', async (_tab, TabStack) => {
    await render(
      <SafeAreaProvider initialMetrics={METRICS}>
        <Providers>
          <TabStack />
        </Providers>
      </SafeAreaProvider>,
    );
    expect(screen.getByTestId('tab-sky')).toBeTruthy();
  });
});
