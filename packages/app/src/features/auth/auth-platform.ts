/** Web: a pointer device takes focus in the first input; touch does not, so the keyboard waits for a tap (7.1, 7.6). */
export const authPointerFine = (): boolean =>
  window.matchMedia('(hover: hover) and (pointer: fine)').matches;

/** The two faces the screen draws first: the sentence's and the wordmark's (auth design.md 5.1). */
const FACES = ['400 16px "Onest"', '650 24px "Schibsted Grotesk"'];

/** Web: resolves when the screen's fonts have loaded, or null when they already have (the screen is ready). */
export const authFontsReady = (): Promise<unknown> | null =>
  FACES.every((face) => document.fonts.check(face))
    ? null
    : Promise.all(FACES.map((face) => document.fonts.load(face)));

/**
 * Web: Today's route loads under the auth screen while the check draws, and the panel then becomes Today's
 * first card (auth design.md 7.9). Native changes screen after the hold, as before.
 */
export const authHandsOff = (): boolean => true;
