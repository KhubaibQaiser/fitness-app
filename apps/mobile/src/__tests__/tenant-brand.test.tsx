import { act, render, screen, waitFor } from '@testing-library/react-native';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { api, configureApiClient, type PublicConfig } from '@gymos/contracts';
import { BRAND_READ_TIMEOUT_MS, COMPILED_BRAND, View } from '@gymos/ui';
import { MobileProviders } from '../mobile-providers';

/**
 * F1r, native: the tenant's brand from /v1/config/public is applied at runtime, before anything of the app
 * mounts, so no frame shows the compiled brand, and a second tenant recolours the same build.
 */

jest.mock('expo-font', () => ({ useFonts: () => [true, null] }));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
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
    await render(<App />);
    await waitFor(() => expect(bg('cta')).toBe('#16A34A'));
    expect(bg('canvas')).not.toBe('#FF0000');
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
