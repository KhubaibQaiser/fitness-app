import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { type ReactNode } from 'react';
import { Appearance } from 'react-native';
import { storage, THEME_MODE_KEY, ThemeModeProvider, useThemeMode } from '@gymos/platform';
import { tamaguiConfig, TamaguiProvider } from '@gymos/ui';

/**
 * Native theme mode (F1b): a stored choice survives a cold start, setMode persists it, and System follows
 * the OS appearance. A cold start renders before app/_layout.tsx hydrates the storage mirror, so these tests
 * leave the mirror empty and put the stored value only in AsyncStorage.
 */

let mockScheme: 'light' | 'dark' = 'light';
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: () => mockScheme,
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const wrapper = ({ children }: { children: ReactNode }) => (
  <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
    <ThemeModeProvider>{children}</ThemeModeProvider>
  </TamaguiProvider>
);
const mount = () => renderHook(() => useThemeMode(), { wrapper });
let setColorScheme: jest.SpiedFunction<typeof Appearance.setColorScheme>;

beforeEach(async () => {
  mockScheme = 'light';
  storage.removeItem(THEME_MODE_KEY);
  await AsyncStorage.clear();
  setColorScheme = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => undefined);
});

afterEach(() => {
  setColorScheme.mockRestore();
});

describe('native theme mode', () => {
  // #191: the system draws the tab bar, the keyboard and its sheets from this. 'auto' follows the phone.
  it.each([
    { preference: 'light', phone: 'dark', told: 'light' },
    { preference: 'dark', phone: 'light', told: 'dark' },
    { preference: 'system', phone: 'light', told: 'auto' },
    { preference: 'system', phone: 'dark', told: 'auto' },
  ] as const)(
    'tells the system "$told" for $preference on a $phone phone',
    async ({ preference, phone, told }) => {
      mockScheme = phone;
      // The other forced mode first, so System's "auto" is a call made after an override.
      await AsyncStorage.setItem(THEME_MODE_KEY, phone);
      const { result } = await mount();
      await waitFor(() => expect(setColorScheme).toHaveBeenLastCalledWith(phone));

      await act(() => result.current.setMode(preference));

      expect(setColorScheme).toHaveBeenLastCalledWith(told);
    },
  );

  it('hands the system back to the phone on a cold start with no stored choice', async () => {
    await mount();

    await waitFor(() => expect(setColorScheme).toHaveBeenCalledWith('auto'));
    expect(setColorScheme).not.toHaveBeenCalledWith('light');
    expect(setColorScheme).not.toHaveBeenCalledWith('dark');
  });

  it.each(['dark', 'light'] as const)('applies a stored %s on a cold start', async (stored) => {
    mockScheme = stored === 'dark' ? 'light' : 'dark';
    await AsyncStorage.setItem(THEME_MODE_KEY, stored);

    const { result } = await mount();

    await waitFor(() => expect(result.current.preference).toBe(stored));
    expect(result.current.mode).toBe(stored);
  });

  it('keeps a choice made before the stored one is read', async () => {
    const getItem = jest.mocked(AsyncStorage.getItem);
    const original = getItem.getMockImplementation();
    let resolve: (value: string | null) => void = () => undefined;
    getItem.mockImplementation(() => new Promise((r) => (resolve = r)));
    try {
      const { result } = await mount();
      expect(getItem).toHaveBeenCalledWith(THEME_MODE_KEY);
      await act(() => result.current.setMode('light'));
      await act(() => resolve('dark'));

      expect(result.current.preference).toBe('light');
    } finally {
      if (original) getItem.mockImplementation(original);
    }
  });

  it('keeps the current choice and warns when reading the stored one fails', async () => {
    const getItem = jest.mocked(AsyncStorage.getItem);
    const original = getItem.getMockImplementation();
    const failure = new Error('storage unavailable');
    getItem.mockImplementation(() => Promise.reject(failure));
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    storage.setItem(THEME_MODE_KEY, 'dark');
    try {
      const { result } = await mount();

      await waitFor(() =>
        expect(warn).toHaveBeenCalledWith(
          expect.stringContaining('reading the stored choice failed'),
          failure,
        ),
      );
      expect(result.current).toMatchObject({ mode: 'dark', preference: 'dark' });
      // Jest fails the test on a rejection left unhandled, which Node reports once the microtasks drain.
      await new Promise((resolve) => setImmediate(resolve));
    } finally {
      warn.mockRestore();
      if (original) getItem.mockImplementation(original);
    }
  });

  it('persists setMode to app storage', async () => {
    const { result } = await mount();

    await act(() => result.current.setMode('dark'));

    expect(result.current.mode).toBe('dark');
    expect(storage.getItem(THEME_MODE_KEY)).toBe('dark');
    expect(await AsyncStorage.getItem(THEME_MODE_KEY)).toBe('dark');
  });

  it('follows the OS appearance while the mode is System, and not once it is forced', async () => {
    mockScheme = 'dark';
    const { result, rerender } = await mount();
    await waitFor(() => expect(result.current.mode).toBe('dark'));
    expect(result.current.preference).toBe('system');

    mockScheme = 'light';
    await rerender({});
    expect(result.current.mode).toBe('light');

    await act(() => result.current.setMode('dark'));
    mockScheme = 'light';
    await rerender({});
    expect(result.current.mode).toBe('dark');
  });
});
