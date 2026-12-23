let unconfirmed = false;

export const noteUnconfirmedSignOut = (): void => {
  unconfirmed = true;
};

export const isSignOutUnconfirmed = (): boolean => unconfirmed;

/** The sign-in screen has shown it: it is not shown again. */
export const clearUnconfirmedSignOut = (): void => {
  unconfirmed = false;
};
