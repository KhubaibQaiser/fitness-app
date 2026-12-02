import { render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { I18nManager, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppScreen } from '@gymos/app/features/shell/app-screen';
import { GateGuard } from '@gymos/app/features/shell/gate-guard';
import { ScreenPath } from '@gymos/app/features/shell/screen-path';
import { getSessionPresence, setSessionPresence } from '@gymos/app/features/shell/session-presence';
import { ApiError } from '@gymos/contracts';
import { PathnameProvider, usePathname } from '@gymos/platform';
import { tamaguiConfig, TamaguiProvider } from '@gymos/ui';

/**
 * F6 fix round 2 on native: a task screen's footer clears the home indicator (B3), a tab screen keeps
 * no 96 px web tab-bar band, each stack screen reads its own route (N7), and the gate's 401 leaves the
 * move to the root guard (N2, the bug D pattern).
 */

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const mockValues = new Map<string, string>();
jest.mock('@gymos/platform', () => ({
  ...jest.requireActual<object>('@gymos/platform'),
  storage: {
    getItem: (key: string) => mockValues.get(key) ?? null,
    setItem: (key: string, value: string) => {
      mockValues.set(key, value);
    },
    removeItem: (key: string) => {
      mockValues.delete(key);
    },
  },
}));

const mockReplace = jest.fn();
jest.mock('solito/navigation', () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn(), back: jest.fn() }),
}));

// Read at render time, so the gate case can swap in a 401.
let mockMe: object = { isSuccess: true, data: { userId: 'coach-a' } };
jest.mock('@gymos/app/api', () => ({
  useMe: () => mockMe,
  useClientDetail: () => ({ data: undefined, isError: false, refetch: jest.fn() }),
}));

// The root layout's provider gives AppScreen these insets.
const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

// The iPad in landscape with the sidebar open: the tab's own provider reports its width on the left.
const IPAD_SIDEBAR = {
  frame: { x: 0, y: 0, width: 1210, height: 834 },
  insets: { top: 24, left: 320, right: 12, bottom: 20 },
};

const renderAt = (pathname: string, node: ReactNode, metrics = METRICS) =>
  render(
    <SafeAreaProvider initialMetrics={metrics}>
      <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
        <PathnameProvider pathname={pathname}>{node}</PathnameProvider>
      </TamaguiProvider>
    </SafeAreaProvider>,
  );

type Instance = ReturnType<typeof screen.getByText>;
// flatten() returns undefined for a node without a style, which its type leaves out.
const styleOf = (node: Instance | null): ViewStyle =>
  (StyleSheet.flatten(node?.props.style as StyleProp<ViewStyle>) as ViewStyle | undefined) ?? {};

const allNodes = (node: Instance): Instance[] => [
  node,
  ...node.children.flatMap((child) => (typeof child === 'string' ? [] : allNodes(child))),
];

beforeEach(() => {
  mockValues.clear();
  mockReplace.mockClear();
  mockMe = { isSuccess: true, data: { userId: 'coach-a' } };
});

describe('AppScreen on native (B3, N7)', () => {
  it("pads a task screen's footer by the bottom inset", async () => {
    await renderAt(
      '/clients/c1/check-in',
      <AppScreen footer={<Text>Save bar</Text>}>
        <Text>Form</Text>
      </AppScreen>,
    );
    expect(styleOf(screen.getByText('Save bar').parent).paddingBottom).toBe(34);
  });

  it("leaves a tab screen's footer unwrapped, beside the body", async () => {
    await renderAt(
      '/tools',
      <AppScreen footer={<Text>Save bar</Text>}>
        <Text>Body</Text>
      </AppScreen>,
    );
    const parent = screen.getByText('Save bar').parent;
    expect(styleOf(parent).paddingBottom).toBeUndefined();
    // The footer's parent is the column that also holds the scroll view, not an inset wrapper.
    expect(parent === null ? [] : allNodes(parent).map((n) => n.type)).toContain('RCTScrollView');
  });

  it("keeps the native tab bar's own inset: no 96 px band under a tab screen", async () => {
    await renderAt(
      '/tools',
      <AppScreen>
        <Text>Body</Text>
      </AppScreen>,
    );
    const root = screen.root;
    if (root === null) throw new Error('nothing rendered');
    const paddings = allNodes(root).map((n) => styleOf(n).paddingBottom);
    expect(paddings).not.toContain(96);
  });

  // iOS collapses the large title only when the screen's root is its scroll view (fix round 3).
  const TAB_ROOTS = ['/', '/clients', '/tools', '/settings'].flatMap((path) =>
    [true, false].map((avoidKeyboard) => ({ path, avoidKeyboard })),
  );

  it.each(TAB_ROOTS)(
    'keeps the scroll view as the root of $path (avoidKeyboard: $avoidKeyboard)',
    async ({ path, avoidKeyboard }) => {
      await renderAt(
        path,
        <View testID="host">
          <AppScreen avoidKeyboard={avoidKeyboard}>
            <Text>Body</Text>
          </AppScreen>
        </View>,
      );
      const root = screen.getByTestId('host').children[0];
      if (root === undefined || typeof root === 'string') throw new Error('AppScreen drew no view');
      expect(root.type).toBe('RCTScrollView');
      expect(root.props.automaticallyAdjustKeyboardInsets).toBe(avoidKeyboard);
    },
  );

  const contentStyle = (node: Instance | undefined): ViewStyle | undefined =>
    StyleSheet.flatten(node?.props.contentContainerStyle as StyleProp<ViewStyle>) as
      ViewStyle | undefined;

  // Fix round 4: a tab screen's content clears the iPad's open sidebar, and its scroll view stays root.
  // Insets are physical; right to left, the sidebar sits on the right and the start side is the right.
  const IPAD_SIDEBAR_RTL = {
    ...IPAD_SIDEBAR,
    insets: { ...IPAD_SIDEBAR.insets, left: 12, right: 320 },
  };
  it.each([
    { device: 'iPad, sidebar open', metrics: IPAD_SIDEBAR, rtl: false, start: 320, end: 12 },
    { device: 'iPad, right to left', metrics: IPAD_SIDEBAR_RTL, rtl: true, start: 320, end: 12 },
    { device: 'phone, portrait', metrics: METRICS, rtl: false, start: 0, end: 0 },
  ])('pads a tab screen by the side insets ($device)', async ({ metrics, rtl, start, end }) => {
    const direction = jest.replaceProperty(I18nManager, 'isRTL', rtl);
    try {
      await renderAt(
        '/clients',
        <View testID="host">
          <AppScreen>
            <Text>Body</Text>
          </AppScreen>
        </View>,
        metrics,
      );
      const root = screen.getByTestId('host').children[0];
      if (root === undefined || typeof root === 'string') throw new Error('AppScreen drew no view');
      expect(root.type).toBe('RCTScrollView');
      expect(contentStyle(root)).toMatchObject({ paddingStart: start, paddingEnd: end });
    } finally {
      direction.restore();
    }
  });

  // The device showed a check-in sheet squeezed by the sidebar's width: a sheet reads the tab's provider.
  it('leaves a task sheet unpadded at the sides, though the tab reports the sidebar', async () => {
    await renderAt(
      '/clients/c1/check-in',
      <View testID="host">
        <AppScreen footer={<Text>Save bar</Text>}>
          <Text>Form</Text>
        </AppScreen>
      </View>,
      IPAD_SIDEBAR,
    );
    const scroll = allNodes(screen.getByTestId('host')).find((n) => n.type === 'RCTScrollView');
    expect(contentStyle(scroll)).toBeUndefined();
    const footer = styleOf(screen.getByText('Save bar').parent);
    expect(footer.paddingBottom).toBe(20);
    expect(footer.paddingStart).toBeUndefined();
  });

  // Fix round 5: the plan editor is a task screen that pushes, so the sidebar can stay beside it.
  it('pads a pushed task screen by the side insets (the plan editor)', async () => {
    await renderAt(
      '/clients/c1/plan',
      <View testID="host">
        <AppScreen>
          <Text>Editor</Text>
        </AppScreen>
      </View>,
      IPAD_SIDEBAR,
    );
    const scroll = allNodes(screen.getByTestId('host')).find((n) => n.type === 'RCTScrollView');
    expect(contentStyle(scroll)).toMatchObject({ paddingStart: 320, paddingEnd: 12 });
  });
});

const PathProbe = () => <Text>{usePathname()}</Text>;

describe('ScreenPath (N7)', () => {
  it('gives a stack screen its own route, not the focused one', async () => {
    await renderAt(
      '/clients/c1/check-in',
      <ScreenPath route={{ name: 'clients/[id]/index', params: { id: 'c2' } }}>
        <PathProbe />
      </ScreenPath>,
    );
    expect(screen.getByText('/clients/c2')).toBeTruthy();
  });
});

describe('the gate on a 401 (N2)', () => {
  it('clears the session and leaves the move to the root guard', async () => {
    setSessionPresence(true);
    mockMe = { isSuccess: false, error: new ApiError(401, 'unauthorized', 'Unauthorized') };
    await renderAt(
      '/',
      <GateGuard>
        <Text>Today</Text>
      </GateGuard>,
    );
    expect(getSessionPresence()).toBe(false);
    // Navigating in the same tick as the session flips names a group the root stack hasn't mounted.
    expect(mockReplace).not.toHaveBeenCalled();
  });
});
