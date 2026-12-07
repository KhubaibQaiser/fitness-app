import type { AuthTokens } from '@gymos/contracts';
import type { AuthBase } from './auth-copy';
import type { AuthAction } from './auth-state';

/**
 * Whether the screen should go to the content of the route now showing: the browser's back or forward moved
 * the route under it. Not while a request waits (a link is ignored then, and the answer decides), and not
 * while a route the screen itself asked for is still on its way.
 */
export const authFollows = ({
  idle,
  asked,
  viewBase,
  route,
}: {
  idle: boolean;
  /** The route this screen asked for and has not seen arrive yet. */
  asked: AuthBase | null;
  /** The route of the content showing. */
  viewBase: AuthBase;
  route: AuthBase;
}): boolean => idle && asked === null && viewBase !== route;

/** The route an action moves the screen to by itself, when it is not a link: the reset that cannot sign in. */
export const authRouteOf = (action: AuthAction): AuthBase | null =>
  action.type === 'resetSignedOut' ? 'signin' : null;

/**
 * Says whether an answer may still be used: the screen is mounted and has not changed content since the
 * request started. A count, not the content's name: back on the same content after leaving it, an old
 * answer is still dropped.
 */
export const authAnswerGuard = () => {
  let alive = true;
  let moves = 0;
  return {
    mounted: () => {
      alive = true;
    },
    unmounted: () => {
      alive = false;
    },
    /** The content changed. */
    moved: () => {
      moves += 1;
    },
    /** Taken when a request starts. */
    take: () => {
      const mine = moves;
      return () => alive && moves === mine;
    },
  };
};

/** The session begins, in this order: the stored hint, the signed-in coach in the cache, then the route change. */
export const authBeginSession = (
  tokens: AuthTokens,
  to: {
    setPresence: (present: boolean) => void;
    setMe: (me: AuthTokens['me']) => void;
    go: () => void;
  },
): void => {
  to.setPresence(true);
  to.setMe(tokens.me);
  to.go();
};
