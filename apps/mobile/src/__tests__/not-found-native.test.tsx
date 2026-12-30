import { fireEvent, render, screen } from '@testing-library/react-native';
import type * as ReactNative from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { setSessionPresence } from '@gymos/app/features/shell/session-presence';
import { ThemeModeProvider } from '@gymos/platform';
import { tamaguiConfig, TamaguiProvider } from '@gymos/ui';
import NotFound from '../../app/+not-found';

/**
 * Native X1 (inbox design.md 5.12, 5.13; plan Q14): the root `+not-found` draws the Glass Deck 404 in the window,
 * signed in and out alike: the deck (decoration), the title, the line and the ways back that follow the session;
 * signed out also the wordmark. Jest lays nothing out and has no UI thread: places and frames are the simulator's.
 */

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
// The scroller is a shared native part (lane 3's N1); this test is about the 404's own parts.
jest.mock('@gymos/app/glass-deck/gd-screen-scroll/gd-screen-scroll', () => {
  const { ScrollView } = jest.requireActual<typeof ReactNative>('react-native');
  return { GdScreenScroll: ScrollView };
});
const mockPush = jest.fn();
jest.mock('solito/navigation', () => ({
  ...jest.requireActual<object>('solito/navigation'),
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
}));

const draw = () =>
  render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, left: 0, right: 0, bottom: 34 },
      }}
    >
      <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
        <ThemeModeProvider>
          <NotFound />
        </ThemeModeProvider>
      </TamaguiProvider>
    </SafeAreaProvider>,
  );

describe('native 404 (X1)', () => {
  beforeEach(() => mockPush.mockClear());

  it('signed in: the words and the ways back to Today and Clients, no wordmark', async () => {
    setSessionPresence(true);
    await draw();
    expect(screen.getByText("This screen isn't on the roster")).toBeTruthy();
    expect(screen.getByText("The page doesn't exist, or it was moved.")).toBeTruthy();
    expect(screen.queryByText('GymOS')).toBeNull();
    await fireEvent.press(screen.getByText('Back to Today'));
    expect(mockPush).toHaveBeenCalledWith('/');
    await fireEvent.press(screen.getByText('View clients'));
    expect(mockPush).toHaveBeenCalledWith('/clients');
  });

  it('signed out: the wordmark and only the way to sign in', async () => {
    setSessionPresence(false);
    await draw();
    expect(screen.getByText('GymOS')).toBeTruthy();
    expect(screen.queryByText('Back to Today')).toBeNull();
    await fireEvent.press(screen.getByText('Go to sign in'));
    expect(mockPush).toHaveBeenCalledWith('/login');
  });

  it('keeps the deck and its "404" from assistive technology', async () => {
    setSessionPresence(true);
    await draw();
    expect(screen.queryByText('404')).toBeNull();
    expect(screen.getByText('404', { includeHiddenElements: true })).not.toBeVisible();
  });
});
