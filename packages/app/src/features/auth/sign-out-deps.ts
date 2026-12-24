import { markSignedOut } from '@gymos/contracts';
import { setSessionPresence } from '../shell/session-presence';
import type { SignOutDeps } from './sign-out';
import { broadcastSignOut } from './sign-out-channel';
import { noteUnconfirmedSignOut } from './sign-out-notice';

/**
 * What a sign-out clears on this device: the session presence, which clears the account's own keys, the kept
 * counts and the query cache. Nothing else: the stored tenant brand, the theme and the remembered email are the
 * device's, and survive it.
 */
export const deviceSignOutDeps = (navigate: SignOutDeps['navigate']): SignOutDeps => ({
  clearLocal: () => setSessionPresence(false),
  markSignedOut,
  broadcast: broadcastSignOut,
  navigate,
  noteUnconfirmed: noteUnconfirmedSignOut,
});
