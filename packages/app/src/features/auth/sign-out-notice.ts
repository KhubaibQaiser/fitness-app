/**
 * A sign-out whose server call failed leaves a one-time notice for the sign-in screen it navigates to. Module
 * state, as the hand-off store: it survives the route change on web (a soft navigation) and on native.
 */
let unconfirmed = false;

export const noteUnconfirmedSignOut = (): void => {
  unconfirmed = true;
};

export const isSignOutUnconfirmed = (): boolean => unconfirmed;

/** The sign-in screen has shown it: it is not shown again. */
export const clearUnconfirmedSignOut = (): void => {
  unconfirmed = false;
};
