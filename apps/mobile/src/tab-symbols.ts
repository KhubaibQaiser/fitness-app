/**
 * iOS draws the tabs' `sf` symbols, so these Android families draw nothing here. Keeping expo-symbols
 * in `tab-symbols.android.ts` keeps its native module out of the iOS bundle (no new iOS dev client).
 */
const none = () => Promise.resolve(null);

export const MD_GLYPHS: Record<string, number> = {};
export const outlineSymbols = { getImageSource: none };
export const boldSymbols = { getImageSource: none };
