import type { AppStateStatus } from 'react-native';
import type * as Mobile from '../configure-mobile-api';

// ADR-0029 Z7: Keychain accessibility, leftover clearing on a fresh install, refresh on foreground.

const mockStore = new Map<string, string>();
const mockSetItem = jest.fn((key: string, value: string, _options?: unknown) => {
  mockStore.set(key, value);
  return Promise.resolve();
});
const mockGetItem = jest.fn((key: string, _options?: unknown) =>
  Promise.resolve(mockStore.get(key) ?? null),
);
const mockDeleteItem = jest.fn((key: string, _options?: unknown) => {
  mockStore.delete(key);
  return Promise.resolve();
});
jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'when-unlocked-this-device-only',
  setItemAsync: (key: string, value: string, options?: unknown) => mockSetItem(key, value, options),
  getItemAsync: (key: string, options?: unknown) => mockGetItem(key, options),
  deleteItemAsync: (key: string, options?: unknown) => mockDeleteItem(key, options),
}));

// The marker file lives in the app's document directory, which a reinstall wipes.
let mockMarkerExists = false;
jest.mock('expo-file-system', () => ({
  Paths: { document: 'document-dir' },
  File: class {
    get exists() {
      return mockMarkerExists;
    }
    create() {
      mockMarkerExists = true;
    }
  },
}));

const mockEnsureFreshSession = jest.fn(() => Promise.resolve(true));
let mockConfig: {
  getAccessToken: () => Promise<string | null>;
  setAccessToken: (token: string | null) => Promise<void>;
  setRefreshToken: (token: string | null) => Promise<void>;
};
jest.mock('@gymos/contracts', () => ({
  configureApiClient: (next: typeof mockConfig) => {
    mockConfig = next;
  },
  ensureFreshSession: () => mockEnsureFreshSession(),
}));

process.env.EXPO_PUBLIC_API_URL = 'http://localhost:8787';
const OPTIONS = { keychainAccessible: 'when-unlocked-this-device-only' };
const jwt = (exp: number) => `h.${Buffer.from(JSON.stringify({ exp })).toString('base64url')}.s`;
const nowSec = () => Math.floor(Date.now() / 1000);

const mockRemove = jest.fn();
const mockAddListener = jest.fn((_type: string, _listener: (state: AppStateStatus) => void) => ({
  remove: mockRemove,
}));
jest.mock('react-native', () => ({
  AppState: {
    addEventListener: (type: string, listener: (state: AppStateStatus) => void) =>
      mockAddListener(type, listener),
  },
}));
let appStateListener: ((state: AppStateStatus) => void) | undefined;
// A fresh module per test: it keeps the install check, the in-memory token and the listener.
const load = (): typeof Mobile => {
  jest.resetModules();
  return jest.requireActual<typeof Mobile>('../configure-mobile-api');
};
const foreground = async () => {
  appStateListener?.('active');
  await new Promise((resolve) => setImmediate(resolve));
};

beforeEach(() => {
  jest.clearAllMocks();
  mockStore.clear();
  mockMarkerExists = true;
  appStateListener = undefined;
  mockAddListener.mockImplementation((_type, listener) => {
    appStateListener = listener;
    return { remove: mockRemove };
  });
});

describe('Keychain accessibility', () => {
  it('passes WHEN_UNLOCKED_THIS_DEVICE_ONLY on every write, read and delete', async () => {
    load().configureMobileApiClient();
    await mockConfig.setAccessToken('a');
    await mockConfig.setRefreshToken('r');
    await mockConfig.getAccessToken();
    await mockConfig.setAccessToken(null);
    await mockConfig.setRefreshToken(null);
    for (const call of [
      ...mockSetItem.mock.calls,
      ...mockGetItem.mock.calls,
      ...mockDeleteItem.mock.calls,
    ]) {
      expect(call[call.length - 1]).toEqual(OPTIONS);
    }
    expect(mockSetItem).toHaveBeenCalledTimes(2);
  });
});

describe('first launch after a new install', () => {
  it('clears leftover Keychain items and leaves the marker', async () => {
    mockMarkerExists = false;
    mockStore.set('gymos.accessToken', 'old');
    mockStore.set('gymos.refreshToken', 'old');
    const mobile = load();
    mobile.configureMobileApiClient();
    expect(await mobile.hasStoredMobileSession()).toBe(false);
    expect(mockStore.size).toBe(0);
    expect(mockMarkerExists).toBe(true);
  });

  it('keeps the session on a normal relaunch', async () => {
    mockStore.set('gymos.refreshToken', 'kept');
    const mobile = load();
    mobile.configureMobileApiClient();
    expect(await mobile.hasStoredMobileSession()).toBe(true);
    expect(mockDeleteItem).not.toHaveBeenCalled();
  });
});

describe('foreground refresh', () => {
  it('refreshes exactly once when the stored access token has expired', async () => {
    mockStore.set('gymos.accessToken', jwt(nowSec() - 10));
    load().configureMobileApiClient();
    await foreground();
    expect(mockEnsureFreshSession).toHaveBeenCalledTimes(1);
  });

  it('does not refresh while the access token is valid', async () => {
    mockStore.set('gymos.accessToken', jwt(nowSec() + 600));
    load().configureMobileApiClient();
    await foreground();
    expect(mockEnsureFreshSession).not.toHaveBeenCalled();
  });

  it('does not refresh without a stored access token, or on a non-active state', async () => {
    const mobile = load();
    mobile.configureMobileApiClient();
    await foreground();
    mockStore.set('gymos.accessToken', jwt(nowSec() - 10));
    appStateListener?.('background');
    await new Promise((resolve) => setImmediate(resolve));
    expect(mockEnsureFreshSession).not.toHaveBeenCalled();
  });

  it('keeps one listener however many times the client is configured', () => {
    const mobile = load();
    mobile.configureMobileApiClient();
    mobile.configureMobileApiClient();
    expect(mockAddListener).toHaveBeenCalledTimes(2);
    expect(mockRemove).toHaveBeenCalledTimes(1);
  });
});
