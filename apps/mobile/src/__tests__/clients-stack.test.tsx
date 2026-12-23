import { render, screen } from '@testing-library/react-native';
import type { ReactElement, ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Text } from 'tamagui';
import { tamaguiConfig, TamaguiProvider } from '@gymos/ui';
import ClientsStack from '../../app/(coach)/(clients)/_layout';

/**
 * Native C2: the roster is the Glass Deck screen, on the tab's sky with no canvas panel and no native bar,
 * while the hub (not rebuilt yet) keeps both (9.33 "On native", O409).
 */

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

type Route = { name: string; params?: object };
type Layout = (args: { route: Route; children: ReactNode }) => ReactElement;
type Options = { headerShown?: boolean } | ((args: { route: Route }) => { headerShown?: boolean });
const mockScreens: { name: string; options?: Options }[] = [];
const mockStacks: { screenLayout?: Layout }[] = [];
jest.mock('expo-router', () => {
  const Stack = (props: { screenLayout?: Layout; children: ReactNode }) => {
    mockStacks.push(props);
    return props.children;
  };
  Stack.Screen = (props: { name: string; options?: Options }) => {
    mockScreens.push(props);
    return null;
  };
  return {
    Stack,
    ThemeProvider: (props: { children: ReactNode }) => props.children,
    usePathname: () => '/clients',
    useTheme: () => ({ dark: true, colors: { background: '#0b0e17', card: '#151a26' } }),
  };
});

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const wrap = (children: ReactNode) => (
  <SafeAreaProvider initialMetrics={METRICS}>
    <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
      {children}
    </TamaguiProvider>
  </SafeAreaProvider>
);

const HUB: Route = { name: 'clients/[clientId]/index', params: { clientId: 'c1' } };
const ROSTER: Route = { name: 'clients/index' };

const optionsOf = (route: Route) => {
  const options = mockScreens.find((s) => s.name === route.name)?.options;
  return typeof options === 'function' ? options({ route }) : options;
};

beforeAll(async () => {
  await render(wrap(<ClientsStack />));
});

describe('the Clients stack (native C2)', () => {
  it('frames the roster with no canvas panel and the hub with one', async () => {
    const layout = mockStacks[0]?.screenLayout;
    if (layout === undefined) throw new Error('The Clients stack has no screenLayout');
    await render(wrap(layout({ route: ROSTER, children: <Text>roster</Text> })));
    expect(screen.getByText('roster')).toBeTruthy();
    expect(screen.queryByTestId('canvas-panel')).toBeNull();
    await render(wrap(layout({ route: HUB, children: <Text>hub</Text> })));
    expect(screen.getByTestId('canvas-panel')).toBeTruthy();
  });

  it('shows no native bar on the roster; the hub keeps its bar', () => {
    expect(optionsOf(ROSTER)?.headerShown).toBe(false);
    expect(optionsOf(HUB)?.headerShown).not.toBe(false);
  });
});
