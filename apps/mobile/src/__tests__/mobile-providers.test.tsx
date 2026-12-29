import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { loadAsync } from 'expo-font';
import { type ReactNode } from 'react';
import { Text } from 'react-native';
import { MobileProviders } from '../mobile-providers';
import { FONT_LOAD_TIMEOUT_MS, fontsFor, fontsSettled } from '../use-font-gate';

jest.mock('expo-font', () => ({
  loadAsync: jest.fn(),
}));

jest.mock('@gymos/app/provider', () => ({
  AppProviders: ({ children }: { children: ReactNode }) => children,
}));

// The tenant brand has applied; tenant-brand.test.tsx covers the wait before it.
jest.mock('@gymos/app/provider/use-tenant-brand', () => ({
  useTenantBrand: () => ({ brand: '#1D4ED8' }),
}));

jest.mock('@gymos/platform', () => ({
  ThemeModeProvider: ({ children }: { children: ReactNode }) => children,
}));

const mockedLoadAsync = jest.mocked(loadAsync);

const mount = () =>
  // RNTL 14's render is async; a render error rejects and fails the test.
  render(
    <MobileProviders openPlace={() => undefined}>
      <Text>first screen</Text>
    </MobileProviders>,
  );

afterEach(() => {
  jest.restoreAllMocks();
  mockedLoadAsync.mockReset();
});

describe('fontsFor', () => {
  it('loads the Urdu faces only for the Urdu locale', () => {
    const urdu = ['NotoNastaliqUrdu', 'NotoNastaliqUrdu-SemiBold', 'NotoNaskhArabic'];
    expect(Object.keys(fontsFor('en-PK'))).not.toEqual(expect.arrayContaining([urdu[0]]));
    expect(Object.keys(fontsFor('ur-PK'))).toEqual(expect.arrayContaining(urdu));
    expect(Object.keys(fontsFor('ur'))).toEqual(expect.arrayContaining(urdu));
    expect(Object.keys(fontsFor('uz-UZ'))).not.toEqual(expect.arrayContaining([urdu[0]]));
  });
});

describe('MobileProviders font gate (N8)', () => {
  it('holds the first screen until Inter has loaded, inside the Tamagui theme', async () => {
    mockedLoadAsync.mockReturnValue(new Promise<void>(() => undefined));

    await mount();

    expect(screen.getByText('Loading…')).toBeTruthy();
    expect(screen.queryByText('first screen')).toBeNull();
    const faces = Object.keys(mockedLoadAsync.mock.calls[0]?.[0] ?? {});
    expect(faces).toEqual([
      'Inter',
      'Inter-Medium',
      'Inter-SemiBold',
      'Inter-Bold',
      'Inter-ExtraBold',
      'archivo-wdth112-700',
      'archivo-wdth125-700',
      'Onest_400Regular',
      'Onest_500Medium',
      'Onest_600SemiBold',
      'Onest_700Bold',
      'SchibstedGrotesk_500Medium',
      'SchibstedGrotesk_600SemiBold',
      'SchibstedGrotesk_700Bold',
    ]);
  });

  it('renders the first screen once the fonts load', async () => {
    mockedLoadAsync.mockResolvedValue(undefined);

    await mount();

    expect(await screen.findByText('first screen')).toBeTruthy();
  });

  it('logs a failed load and shows it with a retry, never silently', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    mockedLoadAsync.mockRejectedValueOnce(new Error('asset missing'));

    await mount();

    expect(await screen.findByText("The app's fonts didn't load.")).toBeTruthy();
    expect(screen.queryByText('first screen')).toBeNull();
    const call = error.mock.calls[0];
    expect(call?.[0]).toBe('[fonts] loading the app fonts failed');
    const payload: unknown = call?.[1];
    if (typeof payload !== 'object' || payload === null || !('error' in payload)) {
      throw new Error('Expected a font load error payload');
    }
    expect(payload.error).toBeInstanceOf(Error);

    // The splash (app/_layout.tsx) waits for this, and a failure releases it.
    await expect(fontsSettled()).resolves.toBe(true);

    mockedLoadAsync.mockResolvedValueOnce(undefined);
    await fireEvent.press(screen.getByText('Try again'));

    expect(await screen.findByText('first screen')).toBeTruthy();
  });

  it('times out a hung load: logged, shown with a retry, and the splash is released', async () => {
    jest.useFakeTimers();
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    mockedLoadAsync.mockReturnValue(new Promise<void>(() => undefined));

    await mount();
    expect(screen.getByText('Loading…')).toBeTruthy();
    let released = false;
    void fontsSettled().then(() => {
      released = true;
    });
    await act(async () => {
      jest.advanceTimersByTime(FONT_LOAD_TIMEOUT_MS - 1);
      await Promise.resolve();
    });
    expect(released).toBe(false);

    await act(async () => {
      jest.advanceTimersByTime(1);
      await Promise.resolve();
    });

    expect(screen.getByText("The app's fonts didn't load.")).toBeTruthy();
    expect(released).toBe(true);
    expect(error.mock.calls[0]?.[0]).toBe('[fonts] loading the app fonts timed out');
    expect(FONT_LOAD_TIMEOUT_MS).toBe(10_000);
    jest.useRealTimers();
  });
});
