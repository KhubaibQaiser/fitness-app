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
  action.type === 'resetSignedOut' || action.type === 'faulted' ? 'signin' : null;

/**
 * The screen's dispatch: an answer that moves the screen to another route by itself asks for that route first,
 * so the follow rule does not send the screen back when the request settles.
 */
export const authRoutedDispatch =
  (dispatch: (action: AuthAction) => void, ask: (base: AuthBase) => void) =>
  (action: AuthAction): void => {
    const to = authRouteOf(action);
    if (to !== null) ask(to);
    dispatch(action);
  };

/** Asks for routes and remembers the one that has not arrived yet. */
export const authAsker = () => {
  let asked: AuthBase | null = null;
  return {
    asked: () => asked,
    /** The route now showing: what was asked for has arrived when it is this one. */
    seen: (route: AuthBase) => {
      if (asked === route) asked = null;
    },
    ask: (base: AuthBase, route: AuthBase, onRoute: (base: AuthBase) => void) => {
      if (base === route) return;
      asked = base;
      onRoute(base);
    },
  };
};

/**
 * A route change inside a React transition whose fault still reaches the caller. React runs the transition's
 * callback at once and reports a throw from it itself, without rethrowing: the fault is kept and thrown after.
 */
export const authInTransition =
  (startTransition: (run: () => void) => void, change: () => void) => (): void => {
    let fault: { cause: unknown } | null = null;
    startTransition(() => {
      try {
        change();
      } catch (cause) {
        // Handed on below: the transition would otherwise keep it from the caller.
        fault = { cause };
      }
    });
    const kept = fault as { cause: unknown } | null;
    if (kept !== null) throw kept.cause;
  };

/**
 * Says whether an answer may still be used: the screen is mounted and has not changed content since the
 * request started. A count, not the content's name: back on the same content after leaving it, an old
 * answer is still dropped.
 */
export const authAnswerGuard = () => {
  let alive = true;
  let moves = 0;
  let view: string | null = null;
  return {
    /** Told the content showing on every render: a different one is a move. */
    showing: (now: string) => {
      if (view !== null && view !== now) moves += 1;
      view = now;
    },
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
