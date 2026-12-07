/** Native is touch: nothing takes focus by itself (7.1, 7.6). */
export const authPointerFine = (): boolean => false;

/** Native: the app's font gate has already loaded the fonts before any screen draws. */
export const authFontsReady = (): Promise<unknown> | null => null;

/** Native: the root stack's guard replaces the screen when the session begins, so it begins after the hold (7.8). */
export const authHandsOff = (): boolean => false;
