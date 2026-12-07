/** Native is touch: nothing takes focus by itself (7.1, 7.6). */
export const authPointerFine = (): boolean => false;

/** Native: the app's font gate has already loaded the fonts before any screen draws. */
export const authFontsReady = (): Promise<unknown> | null => null;
