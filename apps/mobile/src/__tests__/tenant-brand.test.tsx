import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, render, screen, waitFor } from '@testing-library/react-native';
import { StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { usePublicConfig } from '@gymos/app/api';
import { LAST_BRAND_KEY } from '@gymos/app/provider/use-tenant-brand';
import { api, configureApiClient, type PublicConfig } from '@gymos/contracts';
import { storage, THEME_MODE_KEY } from '@gymos/platform';
import {
  applyTenantBrand,
  BRAND_READ_TIMEOUT_MS,
  COMPILED_BRAND,
  deriveBrandTheme,
  floodlight,
  View,
} from '@gymos/ui';
import { MobileProviders } from '../mobile-providers';

/**
 * F1r, native: the tenant's brand from /v1/config/public is applied at runtime, before anything of the app
 * mounts, so no frame shows the compiled brand, and a second tenant recolours the same build.
 */

jest.mock('expo-font', () => ({ useFonts: () => [true, null] }));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
// The real one, wrapped so a test can make it throw.
jest.mock('@gymos/ui', () => {
  const actual = jest.requireActual<{ applyTenantBrand: (brand: never) => string }>('@gymos/ui');
  return { ...actual, applyTenantBrand: jest.fn(actual.applyTenantBrand) };
});
const publicConfig = jest.spyOn(api, 'publicConfig');
const config = (primary: string) =>
  ({ appName: 'GymOS', colors: { primary, accent: '#000000' } }) as unknown as PublicConfig;
const bg = (testID: string): unknown => {
  const props: { style?: StyleProp<ViewStyle> } = screen.getByTestId(testID).props;
  return StyleSheet.flatten(props.style)?.backgroundColor;
};

const App = () => (
  <MobileProviders>
    <View testID="cta" backgroundColor="$actionBg" />
    <View testID="canvas" backgroundColor="$bgCanvas" />
  </MobileProviders>
);

// After mobile-providers' own configure call, so the log names a host.
beforeAll(() => configureApiClient({ baseUrl: 'http://api.test' }));
// Each test is a fresh install on the built-in themes, unless it stores a brand itself; a read nobody arranged
// fails loudly.
beforeEach(async () => {
  for (const key of [LAST_BRAND_KEY, THEME_MODE_KEY]) storage.removeItem(key);
  await AsyncStorage.clear();
  applyTenantBrand(deriveBrandTheme(COMPILED_BRAND));
  publicConfig.mockReset().mockRejectedValue(new Error('unarranged read'));
});

describe('the tenant brand at runtime (native)', () => {
  it('shows no frame of the app, or of the compiled brand, before the tenant brand applies', async () => {
    let resolve: (value: PublicConfig) => void = () => undefined;
    publicConfig.mockReturnValueOnce(new Promise((r) => (resolve = r)));

    await render(<App />);

    // First frame: only the neutral loading overlay.
    expect(screen.queryByTestId('cta')).toBeNull();
    expect(screen.getByLabelText('Loading…')).toBeTruthy();
    expect(JSON.stringify(screen.toJSON())).not.toContain(COMPILED_BRAND);

    resolve(config('#16A34A'));
    await waitFor(() => expect(bg('cta')).toBe('#16A34A'));
  });

  it('recolours for a second tenant without a rebuild', async () => {
    publicConfig.mockResolvedValueOnce(config('#FACC15'));
    await render(<App />);
    await waitFor(() => expect(bg('cta')).toBe('#FACC15'));
    await screen.unmount();

    // Another tenant's install: nothing stored.
    storage.removeItem(LAST_BRAND_KEY);
    publicConfig.mockResolvedValueOnce(config('#0F766E'));
    await render(<App />);
    await waitFor(() => expect(bg('cta')).toBe('#0F766E'));
  });

  it('keeps reserved keys GymOS-owned, whatever the payload carries', async () => {
    const extra = {
      ...config('#16A34A'),
      bgCanvas: '#FF0000',
      colors: { primary: '#16A34A', accent: '#000000', bgCanvas: '#FF0000' },
    };
    publicConfig.mockResolvedValueOnce(extra);
    storage.setItem(THEME_MODE_KEY, 'dark');
    await render(<App />);
    await waitFor(() => expect(bg('cta')).toBe('#16A34A'));
    // The real value, so the test also fails if the brand update dropped the rest of the theme.
    expect(bg('canvas')).toBe(floodlight.themes.dark.bgCanvas);
  });

  it('keeps the brand it read, and applies it at once on the next cold start', async () => {
    publicConfig.mockResolvedValueOnce(config('#16A34A'));
    await render(<App />);
    await waitFor(() => expect(bg('cta')).toBe('#16A34A'));
    await screen.unmount();
    expect(await AsyncStorage.getItem(LAST_BRAND_KEY)).toBe('#16A34A');

    // A cold start: an empty in-memory mirror over the persisted key, and an API that never answers.
    storage.removeItem(LAST_BRAND_KEY);
    await AsyncStorage.setItem(LAST_BRAND_KEY, '#16A34A');
    let answer: (value: PublicConfig) => void = () => undefined;
    publicConfig.mockReturnValueOnce(new Promise((r) => (answer = r)));
    await render(<App />);
    // waitFor gives up after 1 s, well inside the read's 2 s limit: the app didn't wait on the network.
    await waitFor(() => expect(bg('cta')).toBe('#16A34A'));
    answer(config('#16A34A'));
    await waitFor(() => expect(publicConfig).toHaveBeenCalledTimes(2));
  });

  it("refreshes the stored brand for the next launch, without remounting this one's", async () => {
    storage.setItem(LAST_BRAND_KEY, '#16A34A');
    publicConfig.mockResolvedValueOnce(config('#0F766E'));
    await render(<App />);
    await waitFor(() => expect(storage.getItem(LAST_BRAND_KEY)).toBe('#0F766E'));
    expect(bg('cta')).toBe('#16A34A');
  });

  it('seeds the query cache with the config it read, so usePublicConfig reads nothing more', async () => {
    const AppName = () => <Text testID="app-name">{usePublicConfig().data?.appName ?? '…'}</Text>;
    publicConfig.mockResolvedValueOnce(config('#16A34A'));
    await render(
      <MobileProviders>
        <AppName />
      </MobileProviders>,
    );
    await waitFor(() => expect(screen.getByTestId('app-name')).toHaveTextContent('GymOS'));
    expect(publicConfig).toHaveBeenCalledTimes(1);
  });

  it('logs a throw while applying the brand, and opens on the built-in brand', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    jest.mocked(applyTenantBrand).mockImplementationOnce(() => {
      throw new Error('updateTheme failed');
    });
    publicConfig.mockResolvedValueOnce(config('#16A34A'));
    await render(<App />);
    await waitFor(() => expect(bg('cta')).toBe(COMPILED_BRAND));
    expect(error.mock.calls).toEqual([
      [
        `Tenant brand (native start): applying the brand from http://api.test failed: updateTheme failed; using the built-in brand ${COMPILED_BRAND}`,
      ],
    ]);
    error.mockRestore();
  });

  // The owner's answer to F1r: the built-in brand, with the cause logged on one line.
  const logLine = (cause: string) =>
    `Tenant brand (native start): GET http://api.test/v1/config/public failed: ${cause}; using the built-in brand ${COMPILED_BRAND}`;

  it.each([
    [
      'a failed validation',
      () => publicConfig.mockResolvedValueOnce(config('red')),
      'Public config: invalid tenant brand at colors.primary: Invalid tenant brand colour "red": expected #RRGGBB',
    ],
    [
      'a failed read',
      () => publicConfig.mockRejectedValueOnce(new Error('Network request failed')),
      'Network request failed',
    ],
  ])(
    'logs %s with its host and cause, and opens on the built-in brand',
    async (_, arrange, cause) => {
      const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
      arrange();
      await render(<App />);
      await waitFor(() => expect(bg('cta')).toBe(COMPILED_BRAND));
      expect(error.mock.calls).toEqual([[logLine(cause)]]);
      error.mockRestore();
    },
  );

  it('stops waiting after 2 s, logs the timeout and opens on the built-in brand', async () => {
    jest.useFakeTimers();
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    publicConfig.mockReturnValueOnce(new Promise(() => undefined));
    await render(<App />);
    await act(() => jest.advanceTimersByTimeAsync(BRAND_READ_TIMEOUT_MS - 1));
    expect(screen.queryByTestId('cta')).toBeNull();
    await act(() => jest.advanceTimersByTimeAsync(1));
    expect(bg('cta')).toBe(COMPILED_BRAND);
    expect(error.mock.calls).toEqual([[logLine('no answer within 2000 ms')]]);
    error.mockRestore();
    jest.useRealTimers();
  });
});
