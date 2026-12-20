import { onlineManager } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react-native';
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
jest.mock('solito/link', () => ({
  ...jest.requireActual<object>('solito/link'),
  useLink: () => ({ onPress: jest.fn(), href: '/settings' }),
}));
const mockLoad = { pending: false };
const query = () => ({
  data: undefined,
  isPending: mockLoad.pending,
  isError: false,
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
beforeEach(() => {
  mockLoad.pending = false;
  onlineManager.setOnline(true);
});

describe('Tools on native: loading and offline (S10 states 1 and 4)', () => {
  it('loading: every block keeps its box behind the breath, the plate waits at .4, the deck takes no input', async () => {
    mockLoad.pending = true;
    await render(tree());
    // The words are laid out (so no box moves when they arrive) but hidden behind the breath.
    expect(screen.queryByText('Target')).toBeNull();
    expect(screen.getByText('Target', HIDDEN)).toBeTruthy();
    expect(screen.queryByText('Lose fat')).toBeNull();
    expect(screen.getByText('Lose fat', HIDDEN)).toBeTruthy();
    const plate = screen.getByTestId('tools-plate');
    expect(plate).toHaveStyle({ opacity: 0.4 });
    expect(plate.props.pointerEvents).toBe('none');
  });

  it('loaded: nothing breathes', async () => {
    await render(tree());
    expect(screen.getByText('Target')).toBeTruthy();
    expect(screen.getByText('Lose fat')).toBeTruthy();
    expect(screen.getByTestId('tools-plate')).not.toHaveStyle({ opacity: 0.4 });
  });

  it('offline: the pill folds in under the head; nothing is switched off', async () => {
    await render(tree());
    expect(screen.queryByText('Offline. The calculators still work.')).toBeNull();
    await act(() => {
      onlineManager.setOnline(false);
    });
    expect(screen.getByText('Offline. The calculators still work.')).toBeTruthy();
    expect(screen.getByText('Target')).toBeTruthy();
  });
});
