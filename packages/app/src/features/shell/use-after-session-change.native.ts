/**
 * Native: the root layout's `Stack.Protected` guards move to the new session's group by themselves.
 * Navigating in the same tick as the session flips names a group the root stack hasn't mounted yet
 * (the `NAVIGATE … __root` dev error), so there is nothing to do here.
 */
const leaveToGuard = (): void => undefined;

export const useAfterSessionChange = (): ((href: '/' | '/login' | '/signed-out') => void) =>
  leaveToGuard;
