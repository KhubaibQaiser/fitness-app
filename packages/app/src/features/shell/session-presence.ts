import { currentSessionHint, isSessionHintLive } from '@gymos/contracts';
import { isWeb, storage } from '@gymos/platform';
import { clearAccountStorage } from './account-storage';

/** Native's stored presence flag. Web reads the `gymos_hint` cookie instead (ADR-0029 Z2). */
export const AUTH_HINT_KEY = 'gymos.authOk';

const listeners = new Set<() => void>();

/** Web: this page signed out (a 401 or sign-out) before the server's cookies said so. */
let signedOutHere = false;

export const subscribeSessionPresence = (onStoreChange: () => void): (() => void) => {
  listeners.add(onStoreChange);
  return () => {
    listeners.delete(onStoreChange);
  };
};

export const getSessionPresence = (): boolean =>
  isWeb
    ? !signedOutHere && isSessionHintLive(currentSessionHint(), Date.now())
    : storage.getItem(AUTH_HINT_KEY) === '1';

export const hasSignedOutHere = (): boolean => signedOutHere;

export const getServerSessionPresenceSnapshot = (): boolean => false;

const notify = (): void => {
  for (const listener of listeners) listener();
};

export const leaveRestoredPage = (): void => {
  signedOutHere = true;
  notify();
};

export const setSessionPresence = (present: boolean): void => {
  if (isWeb) signedOutHere = !present;
  else if (present) storage.setItem(AUTH_HINT_KEY, '1');
  else storage.removeItem(AUTH_HINT_KEY);
  if (!present) clearAccountStorage();
  notify();
};
