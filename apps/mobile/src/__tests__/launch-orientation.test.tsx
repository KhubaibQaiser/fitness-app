import type { ReactNode } from 'react';
import type * as ReactNative from 'react-native';

/**
 * F6 N1: Android has one manifest orientation for every device, so the root layout sets it at launch.
 * Phones lock to portrait, a device whose shorter side reaches 600 dp rotates, and a failed call logs.
 */

const mockLock = jest.fn((_lock: string) => Promise.resolve());
const mockUnlock = jest.fn(() => Promise.resolve());
jest.mock('expo-screen-orientation', () => ({
  lockAsync: (lock: string) => mockLock(lock),
  unlockAsync: () => mockUnlock(),
  OrientationLock: { PORTRAIT_UP: 'PORTRAIT_UP' },
}));
jest.mock('react-native-gesture-handler', () => ({}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: () => Promise.resolve(true),
  hideAsync: () => Promise.resolve(true),
}));
jest.mock('../use-font-gate', () => ({ fontsSettled: () => Promise.resolve(true) }));
jest.mock('@gymos/app/provider/use-tenant-brand', () => ({
  brandSettled: () => Promise.resolve(true),
}));
jest.mock('../configure-mobile-api', () => ({
  configureMobileApiClient: () => undefined,
  hasStoredMobileSession: () => Promise.resolve(false),
}));
jest.mock('../mobile-providers', () => ({
  MobileProviders: ({ children }: { children: ReactNode }) => children,
}));

// The root layout applies the rule when it loads, so each case loads it fresh on an Android screen.
const launchOn = async (width: number, height: number) => {
  jest.isolateModules(() => {
    const rn = jest.requireActual<typeof ReactNative>('react-native');
    rn.Platform.OS = 'android';
    jest.spyOn(rn.Dimensions, 'get').mockReturnValue({ width, height, scale: 2, fontScale: 1 });
    jest.requireActual<object>('../../app/_layout');
  });
  await new Promise((resolve) => setImmediate(resolve));
};

beforeEach(() => {
  mockLock.mockClear();
  mockUnlock.mockClear();
});

describe('Android orientation at launch (N1)', () => {
  it('locks a phone to portrait', async () => {
    await launchOn(412, 915);
    expect(mockLock).toHaveBeenCalledWith('PORTRAIT_UP');
    expect(mockUnlock).not.toHaveBeenCalled();
  });

  it('leaves a tablet free from a 600 dp shorter side', async () => {
    await launchOn(960, 600);
    expect(mockUnlock).toHaveBeenCalled();
    expect(mockLock).not.toHaveBeenCalled();
  });

  it('logs the cause when the lock fails', async () => {
    const cause = new Error('activity gone');
    mockLock.mockRejectedValueOnce(cause);
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await launchOn(412, 915);
    expect(error).toHaveBeenCalledWith(expect.stringContaining('412x915'), cause);
    error.mockRestore();
  });
});
