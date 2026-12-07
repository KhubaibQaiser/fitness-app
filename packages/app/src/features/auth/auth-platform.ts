/** Web: a pointer device takes focus in the first input; touch does not, so the keyboard waits for a tap (7.1, 7.6). */
export const authPointerFine = (): boolean =>
  window.matchMedia('(hover: hover) and (pointer: fine)').matches;

/** Web: resolves when the page's fonts have loaded, or null when they already have (the screen is ready). */
export const authFontsReady = (): Promise<unknown> | null =>
  document.fonts.status === 'loaded' ? null : document.fonts.ready;
