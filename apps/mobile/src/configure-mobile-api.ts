import { File, Paths } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';
import { AppState, type EventSubscription } from 'react-native';
import { configureApiClient, ensureFreshSession } from '@gymos/contracts';

const ACCESS_KEY = 'gymos.accessToken';
const REFRESH_KEY = 'gymos.refreshToken';

/** Items readable only while the device is unlocked, and never copied to another device (ADR-0029 Z7). */
const STORE_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

let memoryAccess: string | null = null;

/**
 * iOS Keychain items survive deleting the app; the document directory does not. A missing marker
 * file therefore means a new install, and any token in the Keychain is a leftover of the old one.
 */
let installChecked: Promise<void> | null = null;
const clearLeftoversOnNewInstall = (): Promise<void> => {
  installChecked ??= (async () => {
    const marker = new File(Paths.document, 'gymos-install-marker');
    if (!marker.exists) {
      await SecureStore.deleteItemAsync(ACCESS_KEY, STORE_OPTIONS);
      await SecureStore.deleteItemAsync(REFRESH_KEY, STORE_OPTIONS);
      marker.create();
    }
  })().catch((error: unknown) => {
    installChecked = null; // the next read checks again
    throw new Error('Could not check for Keychain leftovers on a new install', { cause: error });
  });
  return installChecked;
};

const readItem = async (key: string): Promise<string | null> => {
  await clearLeftoversOnNewInstall();
  return SecureStore.getItemAsync(key, STORE_OPTIONS);
};

/** The `exp` (epoch seconds) of a JWT access token; null when the token carries none. */
const accessExp = (token: string): number | null => {
  const payload = token.split('.')[1];
  if (payload === undefined) return null;
  const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
  const { exp } = JSON.parse(json) as { exp?: unknown };
  return typeof exp === 'number' ? exp : null;
};

const onAppState = async (state: string): Promise<void> => {
  if (state !== 'active') return;
  memoryAccess ??= await readItem(ACCESS_KEY);
  if (memoryAccess === null) return;
  // A token with no readable expiry counts as expired: a refresh replaces it.
  const exp = accessExp(memoryAccess);
  if (exp === null || exp * 1000 <= Date.now()) await ensureFreshSession();
};

let appStateSubscription: EventSubscription | undefined;

export const hasStoredMobileSession = async (): Promise<boolean> => {
  const refresh = await readItem(REFRESH_KEY);
  if (refresh !== null && refresh.length > 0) return true;
  if (memoryAccess !== null && memoryAccess.length > 0) return true;
  const access = await readItem(ACCESS_KEY);
  return access !== null && access.length > 0;
};

/**
 * Wire the shared contracts client for native: absolute API URL + SecureStore
 * for refresh (and access) tokens. Call once at app boot before any queries.
 */
export const configureMobileApiClient = (onAuthFailure?: () => void): void => {
  const baseUrl = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/$/, '');
  if (!baseUrl) {
    console.warn(
      'EXPO_PUBLIC_API_URL is not set — API calls will fail until configured (e.g. http://localhost:8787)',
    );
  }

  configureApiClient({
    baseUrl,
    clientPlatform: 'mobile',
    getAccessToken: async () => {
      if (memoryAccess) return memoryAccess;
      memoryAccess = await readItem(ACCESS_KEY);
      return memoryAccess;
    },
    setAccessToken: async (token) => {
      memoryAccess = token;
      await clearLeftoversOnNewInstall();
      if (token === null) await SecureStore.deleteItemAsync(ACCESS_KEY, STORE_OPTIONS);
      else await SecureStore.setItemAsync(ACCESS_KEY, token, STORE_OPTIONS);
    },
    getRefreshToken: async () => readItem(REFRESH_KEY),
    setRefreshToken: async (token) => {
      await clearLeftoversOnNewInstall();
      if (token === null) await SecureStore.deleteItemAsync(REFRESH_KEY, STORE_OPTIONS);
      else await SecureStore.setItemAsync(REFRESH_KEY, token, STORE_OPTIONS);
    },
    ...(onAuthFailure !== undefined ? { onAuthFailure } : {}),
  });

  // Refresh when the app returns to the foreground with an expired access token. The root layout and the
  // providers both configure the client, so the earlier subscription goes first. A failed refresh is
  // reported by the next request, which meets the expired token and refreshes (or signs out) itself.
  appStateSubscription?.remove();
  appStateSubscription = AppState.addEventListener('change', (state) => {
    onAppState(state).catch((error: unknown) => {
      console.warn('[gymos] foreground session refresh failed', error);
    });
  });
};
