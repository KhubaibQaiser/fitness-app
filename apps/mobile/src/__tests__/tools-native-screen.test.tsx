import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ToolsNativeScreen } from '@gymos/app/features/tools-deck/tools-native-screen.native';
import { tamaguiConfig, TamaguiProvider } from '@gymos/ui';
import { withLayoutRead } from './support/layout-read';

withLayoutRead();

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('solito/navigation', () => ({
  ...jest.requireActual<object>('solito/navigation'),
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
  usePathname: () => '/tools',
}));
// The units line's Account link navigates through Solito; this test has no navigator.
jest.mock('solito/link', () => ({
  ...jest.requireActual<object>('solito/link'),
  useLink: () => ({ onPress: jest.fn(), href: '/settings' }),
}));
const mockLoad = { isError: false };
const query = () => ({
  data: undefined,
  isPending: false,
  isError: mockLoad.isError,
  refetch: jest.fn(),
});
jest.mock('@gymos/app/api', () => ({
  ...jest.requireActual<object>('@gymos/app/api'),
  useMe: () => query(),
  usePublicConfig: () => query(),
}));

const METRICS = {
  frame: { x: 0, y: 0, width: 402, height: 874 },
  insets: { top: 62, left: 0, right: 0, bottom: 34 },
};
const tree = () => (
  <SafeAreaProvider initialMetrics={METRICS}>
    <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
      <GestureHandlerRootView>
        <ToolsNativeScreen />
      </GestureHandlerRootView>
    </TamaguiProvider>
  </SafeAreaProvider>
);
const HIDDEN = { includeHiddenElements: true } as const;
const scroller = () => screen.getByTestId('gd-screen-scroll');
const sticky = (): unknown => scroller().props.stickyHeaderIndices;
beforeEach(() => {
  mockLoad.isError = false;
});

describe('Glass Deck Tools on native (S10)', () => {
  it('draws the head, the plate, the results pane and the TDEE wells', async () => {
    await render(tree());
    expect(screen.getByRole('heading', { name: 'Tools' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Guides' })).toBeTruthy();
    for (const calc of ['BMI', 'Macro split']) expect(screen.getByText(calc)).toBeTruthy();
    // TDEE is the plate's first choice and a side figure's name.
    expect(screen.getAllByText('TDEE')).toHaveLength(2);
    expect(screen.getByText('Target')).toBeTruthy();
    for (const well of ['Body', 'Activity', 'Goal'])
      expect(screen.getByRole('heading', { name: well })).toBeTruthy();
    expect(screen.getByRole('adjustable', { name: 'Activity level' })).toBeTruthy();
    expect(screen.getByRole('adjustable', { name: 'Calorie target' })).toBeTruthy();
  });

  it('pins the results pane as the scroller sticky header, then takes the bar fill past the plate (9.34)', async () => {
    await render(tree());
    expect(sticky()).toEqual([3]);
    const pinned = () => screen.getByTestId('tools-results-pinned', HIDDEN);
    expect(pinned()).toHaveStyle({ opacity: 0 });
    // The plate ends 130 down the content; the pane pins past 130 + 12.
    await fireEvent(screen.getByTestId('tools-plate'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 66, width: 370, height: 64 } },
    });
    await fireEvent.scroll(scroller(), { nativeEvent: { contentOffset: { x: 0, y: 140 } } });
    expect(pinned()).toHaveStyle({ opacity: 0 });
    await fireEvent.scroll(scroller(), { nativeEvent: { contentOffset: { x: 0, y: 150 } } });
    expect(pinned()).toHaveStyle({ opacity: 1 });
  });

  it('rises the results pane inside the sticky child, which React Native restyles to pin it (7.1)', async () => {
    await render(tree());
    // ScrollViewStickyHeader moves the sticky child's style onto its own core Animated.View and gives the child
    // `flex: 1`, so a Reanimated style there would not run: the rise sits one view in.
    const rise = screen.getByTestId('tools-results-rise', HIDDEN);
    expect(rise.parent?.props.style).toEqual({ marginTop: 12 });
    expect(within(rise).getByTestId('tools-results', HIDDEN)).toBeTruthy();
  });

  it('shows and hides the working from the round button', async () => {
    await render(tree());
    const more = screen.getByRole('button', { name: 'Show the working' });
    expect(more).toBeCollapsed();
    await fireEvent.press(more);
    expect(screen.getByRole('button', { name: 'Hide the working' })).toBeExpanded();
    expect(screen.getAllByTestId('tools-working-row').length).toBeGreaterThan(0);
  });

  it('switches to BMI and the macro split', async () => {
    await render(tree());
    await fireEvent.press(screen.getByText('BMI'));
    expect(screen.getAllByTestId('tools-bmi-band', HIDDEN)).toHaveLength(4);
    expect(screen.queryByRole('heading', { name: 'Activity' })).toBeNull();
    await fireEvent.press(screen.getByText('Macro split'));
    expect(screen.getByRole('heading', { name: 'Split' })).toBeTruthy();
    expect(screen.getAllByTestId('tools-macro-part', HIDDEN)).toHaveLength(3);
  });

  it('names the bad fields in one line under the group when a field is left', async () => {
    const say = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    await render(tree());
    const weight = screen.getByLabelText('Weight, in kg');
    await fireEvent.changeText(weight, '0');
    await fireEvent(weight, 'blur');
    expect(screen.getByLabelText('Weight, in kg').props['aria-invalid']).toBe(true);
    expect(screen.getByRole('alert')).toHaveTextContent(/Weight/);
    // iOS does not announce a view by its alert role, so the line's words are said (web's role="alert").
    expect(say).toHaveBeenCalledWith(expect.stringMatching(/Weight/));
  });

  it('when the units or pace settings fail: the note with retry, no plate, no pane, nothing pinned', async () => {
    mockLoad.isError = true;
    await render(tree());
    expect(screen.getByText("Can't load the calculators")).toBeTruthy();
    expect(screen.queryByText('TDEE')).toBeNull();
    expect(screen.queryByText('Target')).toBeNull();
    expect(sticky()).toBeUndefined();
  });
});
