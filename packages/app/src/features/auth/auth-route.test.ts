import { describe, expect, it, vi } from 'vitest';
import {
  authAnswerGuard,
  authAsker,
  authBeginSession,
  authFollows,
  authInTransition,
  authRoutedDispatch,
  authRouteOf,
} from './auth-route';

describe('following the route (fix round 2, C1 and C2)', () => {
  const base = { idle: true, asked: null, viewBase: 'signin', route: 'signin' } as const;
  it('follows the browser’s back and forward: the route moved and nothing was asked', () => {
    expect(authFollows({ ...base, route: 'signup' })).toBe(true);
    expect(authFollows(base)).toBe(false);
  });
  it('waits while a request is pending, and while a route this screen asked for is on its way', () => {
    expect(authFollows({ ...base, route: 'signup', idle: false })).toBe(false);
    expect(authFollows({ ...base, viewBase: 'signup', asked: 'signup' })).toBe(false);
  });
  it('a reset that cannot sign in moves the route too, so the screen is not sent back to forgot', () => {
    expect(authRouteOf({ type: 'resetSignedOut', fine: true, from: 'reset' })).toBe('signin');
    expect(authRouteOf({ type: 'submit' })).toBeNull();
    expect(authRouteOf({ type: 'next', email: 'e', fine: true, from: 'forgot' })).toBeNull();
    // The view is sign in, the route still says forgot, and sign in was asked for: no going back.
    expect(authFollows({ idle: true, asked: 'signin', viewBase: 'signin', route: 'forgot' })).toBe(
      false,
    );
    // Without the ask (the fault): the screen would be sent back to forgot.
    expect(authFollows({ idle: true, asked: null, viewBase: 'signin', route: 'forgot' })).toBe(
      true,
    );
  });
});

describe('whether an answer may still be used (C2)', () => {
  it('yes while the screen is mounted and on the content the request came from', () => {
    const guard = authAnswerGuard();
    const still = guard.take();
    expect(still()).toBe(true);
    guard.moved();
    expect(still()).toBe(false);
  });
  it('A to B to A: the content is the same again, the answer is still dropped', () => {
    const guard = authAnswerGuard();
    const still = guard.take();
    guard.moved();
    guard.moved();
    expect(still()).toBe(false);
    expect(guard.take()()).toBe(true);
  });
  it('no after an unmount, yes again after a remount (Strict Mode mounts twice)', () => {
    const guard = authAnswerGuard();
    const still = guard.take();
    guard.unmounted();
    expect(still()).toBe(false);
    guard.mounted();
    expect(guard.take()()).toBe(true);
  });
});

describe('the session begins (7.8)', () => {
  it('the hint, then the coach in the cache, then the route change', () => {
    const order: string[] = [];
    const me = { id: 'u' } as never;
    authBeginSession(
      { accessToken: 't', expiresIn: 1, me },
      {
        setPresence: (present) => order.push(`hint ${present}`),
        setMe: (value) => order.push(value === me ? 'me' : 'wrong me'),
        go: () => order.push('route'),
      },
    );
    expect(order).toEqual(['hint true', 'me', 'route']);
  });
});

describe('asking for a route, and the dispatch that moves the route with the content (fix round 3, R5)', () => {
  it('remembers what it asked for until that route is seen, and asks for nothing when already there', () => {
    const asker = authAsker();
    const onRoute = vi.fn();
    asker.ask('signin', 'signin', onRoute);
    expect(onRoute).not.toHaveBeenCalled();
    asker.ask('signin', 'forgot', onRoute);
    expect(onRoute).toHaveBeenCalledWith('signin');
    expect(asker.asked()).toBe('signin');
    asker.seen('forgot');
    expect(asker.asked()).toBe('signin');
    asker.seen('signin');
    expect(asker.asked()).toBeNull();
  });
  it('an answer that moves the screen to sign in asks for the sign-in route before it is dispatched', () => {
    const order: string[] = [];
    const dispatch = authRoutedDispatch(
      (action) => order.push(`dispatch ${action.type}`),
      (base) => order.push(`ask ${base}`),
    );
    dispatch({ type: 'resetSignedOut', fine: true, from: 'reset' });
    dispatch({ type: 'faulted', fine: true, from: 'code' });
    dispatch({ type: 'submit' });
    expect(order).toEqual([
      'ask signin',
      'dispatch resetSignedOut',
      'ask signin',
      'dispatch faulted',
      'dispatch submit',
    ]);
  });
  it('the guard counts a change of content when it is told the content showing', () => {
    const guard = authAnswerGuard();
    guard.showing('signin');
    const still = guard.take();
    guard.showing('signin');
    expect(still()).toBe(true);
    guard.showing('forgot');
    expect(still()).toBe(false);
  });
  it('a route change that throws inside a transition still reaches the caller (R2)', () => {
    const fault = new Error('route');
    // React's startTransition runs its callback at once and reports a throw itself, without rethrowing it.
    const startTransition = (run: () => void) => {
      try {
        run();
      } catch {
        // swallowed, as React does for the caller
      }
    };
    expect(() =>
      authBeginSession(
        { accessToken: 't', expiresIn: 1, me: {} as never },
        {
          setPresence: () => undefined,
          setMe: () => undefined,
          go: authInTransition(startTransition, () => {
            throw fault;
          }),
        },
      ),
    ).toThrow(fault);
  });
});
