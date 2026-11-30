import { render, screen, waitFor } from '@testing-library/react-native';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { api, type PublicConfig } from '@gymos/contracts';
import { COMPILED_BRAND, View } from '@gymos/ui';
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

  it.each([
    ['an invalid brand', () => publicConfig.mockResolvedValueOnce(config('red'))],
    ['an unreachable API', () => publicConfig.mockRejectedValueOnce(new Error('Network'))],
  ])('logs %s with context and opens on the compiled brand', async (_, arrange) => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    arrange();
    await render(<App />);
    await waitFor(() => expect(bg('cta')).toBe(COMPILED_BRAND));
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining('Tenant brand (native start)'),
      expect.any(Error),
    );
    error.mockRestore();
  });
});
