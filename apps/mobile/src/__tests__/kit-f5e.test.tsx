import { fireEvent, render, screen } from '@testing-library/react-native';
import { createRef, type ComponentProps, type ReactElement, type ReactNode } from 'react';
import { RefreshControl, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppScreen } from '@gymos/app/features/shell/app-screen';
import { PathnameProvider } from '@gymos/platform';
import { QueueRow, tamaguiConfig, TamaguiProvider, type TamaguiElement } from '@gymos/ui';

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

describe("AppScreen's refresh control and pinned header (F5e)", () => {
  // The screen's own scroll view, the host element that carries both props.
  const scrollProps = () => {
    let node = screen.getByText('Queue').parent;
    while (node && node.type !== 'RCTScrollView') node = node.parent;
    if (!node) throw new Error('no scroll view');
    return node.props as {
      stickyHeaderIndices?: number[];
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
});
