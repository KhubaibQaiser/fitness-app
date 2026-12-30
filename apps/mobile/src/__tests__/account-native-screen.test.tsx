import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import type * as ReactNative from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AccountScreen } from '@gymos/app/features/account/account-screen.native';
import type * as Logout from '@gymos/app/features/auth/use-logout';
import type { Me } from '@gymos/contracts';
import { ThemeModeProvider } from '@gymos/platform';
import { GLASS_DECK_COLORS, tamaguiConfig, TamaguiProvider } from '@gymos/ui';

/**
 * Native Account (S11, A1): the phone screen draws the who block, Profile, Units, This device, Meal planner,
 * Security and About from `GET /v1/me`; the unit choices take no touch while loading; a failed first load
 * shows the note and keeps This device, Security and About (state 3); the meal row opens its editor.
 */

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
// The scroller and the well are shared native parts (lane 3's N1); this test is about Account's own blocks.
jest.mock('@gymos/app/glass-deck/gd-screen-scroll/gd-screen-scroll', () => {
  const { ScrollView } = jest.requireActual<typeof ReactNative>('react-native');
  return { GdScreenScroll: ScrollView };
});
jest.mock('@gymos/app/glass-deck/gd-well-section/gd-well-section', () => {
  const { Text, View } = jest.requireActual<typeof ReactNative>('react-native');
  return {
    GdWellSection: ({
      title,
      status,
      children,
    }: {
      title: string;
      status?: ReactNode;
      children: ReactNode;
    }) => (
      <View accessibilityLabel={title}>
        <Text>{title}</Text>
        {status}
        {children}
      </View>
    ),
  };
});
const mockPush = jest.fn();
jest.mock('solito/navigation', () => ({
  ...jest.requireActual<object>('solito/navigation'),
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
  usePathname: () => '/settings',
}));
const mockMe: { answer: unknown } = { answer: undefined };
jest.mock('@gymos/app/api', () => ({
  ...jest.requireActual<object>('@gymos/app/api'),
  useMe: () => mockMe.answer,
  useUpdateMe: () => ({ mutateAsync: jest.fn() }),
}));
jest.mock('@gymos/app/features/auth/use-logout', () => ({
  useLogout: (): ReturnType<typeof Logout.useLogout> => ({
    logout: jest.fn(),
    logoutAll: jest.fn(),
    isPending: false,
    error: null,
    everywhereFailure: null,
  }),
}));

const me: Me = {
  userId: 'u1',
  name: 'Demo Coach',
  email: 'coach@example.test',
  orgName: 'Demo Gym',
  locale: 'en',
  unitPref: 'metric',
  unitPrefs: { weight: 'kg', height: 'cm', length: 'cm' },
  defaultCountry: 'GB',
  currencyPref: 'GBP',
  roles: ['COACH'],
};

const answer = (over: object) => ({
  data: undefined,
  isPending: false,
  isError: false,
  refetch: jest.fn(),
  ...over,
});

const draw = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
        <SafeAreaProvider
          initialMetrics={{
            frame: { x: 0, y: 0, width: 390, height: 844 },
            insets: { top: 47, left: 0, right: 0, bottom: 34 },
          }}
        >
          <ThemeModeProvider>
            <AccountScreen />
          </ThemeModeProvider>
        </SafeAreaProvider>
      </TamaguiProvider>
    </QueryClientProvider>,
  );

describe('native Account', () => {
  beforeEach(() => mockPush.mockClear());

  it('draws every well from the account', async () => {
    mockMe.answer = answer({ data: me });
    await draw();
    for (const words of [
      'Account',
      'Demo Coach',
      'coach@example.test',
      'Demo Gym',
      'Coach',
      'Weight',
      'Height',
      'Measurements',
      'Appearance',
      'Surfaces',
      'Meal naming instructions',
      'Sign out',
      'Sign out of all devices',
      '0.1.0-pilot',
    ])
      expect(screen.getByText(words)).toBeTruthy();
    // The initials are decoration: the name beside them is what a screen reader reads.
    expect(screen.getByText('DC', { includeHiddenElements: true })).not.toBeVisible();
  });

  it('opens the meal naming editor from its row', async () => {
    mockMe.answer = answer({ data: me });
    await draw();
    await fireEvent.press(screen.getByLabelText('Meal naming instructions'));
    expect(mockPush).toHaveBeenCalledWith('/settings/meal-planner');
  });

  it('takes no touch on the unit choices while loading, and keeps This device on', async () => {
    mockMe.answer = answer({ isPending: true });
    await draw();
    expect(screen.queryByText('Demo Coach')).toBeNull();
    const units = screen.getByLabelText('Weight', { includeHiddenElements: true });
    expect(units).not.toBeVisible();
    expect(screen.getByLabelText('Appearance')).toBeVisible();
  });

  it('shows the note on a failed first load and keeps Security and About', async () => {
    mockMe.answer = answer({ isError: true });
    await draw();
    expect(screen.getByText("Can't load your account")).toBeTruthy();
    // Web draws this note as the window note, so its line is `ink-sky`, not the in-flow `ink-2` (O423).
    expect(screen.getByText('Check your connection, then try again.')).toHaveStyle({
      color: GLASS_DECK_COLORS.light.inkSky,
    });
    expect(screen.queryByText('Weight')).toBeNull();
    expect(screen.queryByText('Meal naming instructions')).toBeNull();
    expect(screen.getByText('Sign out')).toBeTruthy();
    expect(screen.getByText('0.1.0-pilot')).toBeTruthy();
  });
});
