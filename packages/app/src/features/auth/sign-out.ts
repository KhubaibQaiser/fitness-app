import { ApiError } from '@gymos/contracts';

export type SignOutDeps = {
  /** Forgets the account on this device: its storage and the session presence. */
  clearLocal: () => void;
  /** `/signed-out` also removes web's session cookies, which a failed server call left in place. */
  navigate: (href: '/login' | '/signed-out') => void;
  /** Leaves the one-time notice for the sign-in screen. */
  noteUnconfirmed: () => void;
};

/**
 * Signs out, split by intent. "This device" always ends here, even when the server cannot be reached; a failed
 * call leaves the notice that the server's session may stay active. "Everywhere" ends here only once the server
 * has confirmed: on failure nothing is cleared and the error is returned, so the coach can retry. A 401 means
 * the session is already gone: both end locally. Returns the error to show, or null.
 */
export const signOut = async (
  action: () => Promise<void>,
  everywhere: boolean,
  deps: SignOutDeps,
): Promise<Error | null> => {
  let href: '/login' | '/signed-out' = '/login';
  try {
    await action();
  } catch (cause) {
    if (cause instanceof ApiError && cause.status === 401) {
      href = '/signed-out';
    } else if (everywhere) {
      return cause instanceof Error ? cause : new Error('Sign out failed');
    } else {
      console.error('Sign out: the server call failed, signed out on this device only', { cause });
      deps.noteUnconfirmed();
      href = '/signed-out';
    }
  }
  deps.clearLocal();
  deps.navigate(href);
  return null;
};
