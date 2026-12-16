import { currentSessionHint, isSessionHintLive, markSignedOut } from '@gymos/contracts';
import { toast } from '@gymos/ui';
import { setSessionPresence } from '../shell/session-presence';
import { AUTH_SESSION_ENDED } from './auth-copy';
import { broadcastSessionEnded } from './sign-out-channel';

export type SessionEndedDeps = {
  /** True when `gymos_hint` is still a live session, read before anything writes the cookie. */
  hintLive: boolean;
  markSignedOut: () => void;
  /** `setSessionPresence(false)`, which clears the query cache through its subscriber. */
  clearPresence: () => void;
  broadcast: () => void;
  toast: (message: string) => void;
  pathname: string;
  replace: (href: '/login') => void;
};

const onAuthPath = (pathname: string): boolean =>
  pathname === '/login' || pathname === '/signup' || pathname === '/forgot-password';

/** Longer than the 4 s info toast: the coach is sent to sign-in and still needs to read it. */
const SESSION_ENDED_TOAST_MS = 8_000;

const showSessionEndedToast = (): void => {
  toast.error(AUTH_SESSION_ENDED, undefined, SESSION_ENDED_TOAST_MS);
};

/**
 * ADR-0030 Decision 2, in this order. The tab whose refresh failed runs it. A `BroadcastChannel`
 * does not hear its own post, so this tab also toasts and leaves; the other tabs do not run this.
 */
export const sessionEnded = (deps: SessionEndedDeps): void => {
  if (deps.hintLive) deps.markSignedOut();
  deps.clearPresence();
  deps.broadcast();
  deps.toast(AUTH_SESSION_ENDED);
  if (!onAuthPath(deps.pathname)) deps.replace('/login');
};

let replaceLogin: ((href: '/login') => void) | null = null;

/** The mounted web client registers `router.replace`. The refresh callback is not a hook. */
export const registerSessionEndedReplace = (replace: (href: '/login') => void): void => {
  replaceLogin = replace;
};

/** Web `onAuthFailure`. Reads the hint and the path when the refresh fails. */
export const onWebAuthFailure = (): void => {
  sessionEnded({
    hintLive: isSessionHintLive(currentSessionHint(), Date.now()),
    markSignedOut,
    clearPresence: () => setSessionPresence(false),
    broadcast: broadcastSessionEnded,
    toast: showSessionEndedToast,
    pathname: typeof location === 'undefined' ? '' : location.pathname,
    replace: (href) => {
      replaceLogin?.(href);
    },
  });
};

/**
 * Another tab heard `session-ended`. It shows the same sentence, clears presence, and leaves.
 * It does not post again, and it does not write the hint: the tab that failed already did.
 */
export const sessionEndedElsewhere = (replace: (href: '/login') => void): void => {
  setSessionPresence(false);
  showSessionEndedToast();
  replace('/login');
};
