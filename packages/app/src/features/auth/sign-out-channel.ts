import { isWeb } from '@gymos/platform';

/**
 * Sign-out across tabs (ADR-0029 Z5): the tab that signs out posts `logout` on `gymos-auth`, and every
 * other tab of the app goes to /login. A failed refresh posts `session-ended` instead (ADR-0030), which
 * is the only message that shows "Your session ended." Where there is no BroadcastChannel (native, old
 * browsers) both do nothing: the other tabs meet the cleared session on their next request instead.
 */
export const AUTH_CHANNEL = 'gymos-auth';
const LOGOUT = 'logout';
const SESSION_ENDED = 'session-ended';

/** One channel per tab for posting and listening: a channel never hears its own posts, so this tab skips them. */
let channel: BroadcastChannel | null = null;
const tabChannel = (): BroadcastChannel | null => {
  // Native has no tabs; Node's own BroadcastChannel (native tests) would hold the process open.
  if (!isWeb || typeof BroadcastChannel === 'undefined') return null;
  channel ??= new BroadcastChannel(AUTH_CHANNEL);
  return channel;
};

export const broadcastSignOut = (): void => {
  tabChannel()?.postMessage(LOGOUT);
};

/** Calls `onSignOut` when another tab signs out. Returns the unsubscribe. */
export const onSignOutElsewhere = (onSignOut: () => void): (() => void) => {
  const current = tabChannel();
  if (current === null) return () => undefined;
  const listener = (event: MessageEvent) => {
    if (event.data === LOGOUT) onSignOut();
  };
  current.addEventListener('message', listener);
  return () => {
    current.removeEventListener('message', listener);
  };
};

/** The tab whose refresh failed. Not `logout`: a deliberate Sign out does not show the session sentence. */
export const broadcastSessionEnded = (): void => {
  tabChannel()?.postMessage(SESSION_ENDED);
};

/** Calls `onEnded` when another tab's refresh failed. Returns the unsubscribe. */
export const onSessionEndedElsewhere = (onEnded: () => void): (() => void) => {
  const current = tabChannel();
  if (current === null) return () => undefined;
  const listener = (event: MessageEvent) => {
    if (event.data === SESSION_ENDED) onEnded();
  };
  current.addEventListener('message', listener);
  return () => {
    current.removeEventListener('message', listener);
  };
};
