import { markSignedOut } from '@gymos/contracts';
import { clearAccountStorage } from '../shell/account-storage';
import { setSessionPresence } from '../shell/session-presence';
import type { SignOutDeps } from './sign-out';
import { broadcastSignOut } from './sign-out-channel';
import { noteUnconfirmedSignOut } from './sign-out-notice';

/**
 * What a sign-out clears on this device: the account's own keys and the session presence (which clears the
 * query cache). Nothing else: the stored tenant brand and the theme are the device's, and survive it.
 */
export const deviceSignOutDeps = (
  userId: string | undefined,
  navigate: SignOutDeps['navigate'],
): SignOutDeps => ({
  clearLocal: () => {
    if (userId !== undefined) clearAccountStorage(userId);
    setSessionPresence(false);
  },
  markSignedOut,
  broadcast: broadcastSignOut,
  navigate,
  noteUnconfirmed: noteUnconfirmedSignOut,
});
