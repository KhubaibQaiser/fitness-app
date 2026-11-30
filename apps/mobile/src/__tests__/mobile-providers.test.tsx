import { fireEvent, render, screen } from '@testing-library/react-native';
import { loadAsync } from 'expo-font';
import { type ReactNode } from 'react';
import { Text } from 'react-native';
import { MobileProviders } from '../mobile-providers';

jest.mock('expo-font', () => ({
  loadAsync: jest.fn(),
}));

jest.mock('@gymos/app/provider', () => ({
  AppProviders: ({ children }: { children: ReactNode }) => children,
}));

jest.mock('@gymos/platform', () => ({
  ThemeModeProvider: ({ children }: { children: ReactNode }) => children,
}));

const mockedLoadAsync = jest.mocked(loadAsync);

const mount = () =>
  // RNTL 14's render is async; a render error rejects and fails the test.
  render(
    <MobileProviders>
      <Text>first screen</Text>
    </MobileProviders>,
  );

afterEach(() => {
  jest.restoreAllMocks();
  mockedLoadAsync.mockReset();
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
      'ArchivoSemiExpanded-Bold',
      'ArchivoExpanded-Bold',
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
    const call = error.mock.calls[0] as unknown as [string, { error: unknown }];
    expect(call[0]).toBe('[fonts] loading Inter failed');
    expect(call[1].error).toBeInstanceOf(Error);

    mockedLoadAsync.mockResolvedValueOnce(undefined);
    await fireEvent.press(screen.getByText('Try again'));

    expect(await screen.findByText('first screen')).toBeTruthy();
  });
});
