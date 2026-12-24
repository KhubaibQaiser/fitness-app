import { ApiError } from '@gymos/contracts';
import type { LoginNotice } from '../shell/login-notice';

export type SignOutDeps = {
  /** Forgets the account on this device: its storage and the session presence (which clears the query cache). */
  clearLocal: () => void;
  /** Web: the server call failed, so the hint says `signed-out` until a later load's logout reaches the API. */
  markSignedOut: () => void;
  /** Sends this app's other tabs to /login. */
  broadcast: () => void;
  navigate: (href: '/login', notice?: LoginNotice) => void;
  /** Leaves the one-time notice for the sign-in screen. */
  noteUnconfirmed: () => void;
};

/**
 * Signs out, split by intent. "This device" always ends here, even when the server cannot be reached; a failed
 * call marks the browser signed out (ADR-0029 Z5) and leaves the notice that the server's session may stay
 * active. "Everywhere" ends here only once the server has confirmed: on failure nothing is cleared and the
 * error is returned, so the coach can retry. A 401 means the session is already gone: both end locally.
 * Returns the error to show, or null.
 */
export const signOut = async (
  action: () => Promise<void>,
  everywhere: boolean,
  deps: SignOutDeps,
): Promise<Error | null> => {
  let notice: LoginNotice | undefined;
  try {
    await action();
  } catch (cause) {
    if (cause instanceof ApiError && cause.status === 401) {
      // Already gone: the API's 401 cleared the session cookies and the hint.
    } else if (everywhere) {
      return cause instanceof Error ? cause : new Error('Sign out failed');
    } else {
      console.error('Sign out: the server call failed, signed out on this device only', { cause });
      notice = 'sign-out-unconfirmed';
      deps.noteUnconfirmed();
      deps.markSignedOut();
    }
  }
  deps.clearLocal();
  deps.broadcast();
  deps.navigate('/login', notice);
  return null;
};
