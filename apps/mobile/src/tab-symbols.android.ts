import { loadAsync, renderToImageAsync } from 'expo-font';
import { unstable_getMaterialSymbolSourceAsync } from 'expo-symbols';
import bold from 'expo-symbols/androidWeights/bold';

/** The tabs' Material Symbols code points, as expo-symbols 58's glyph table has them (checked by a test). */
export const MD_GLYPHS: Record<string, number> = {
  checklist: 0xe6b1,
  group: 0xe7ef,
  build: 0xe869,
  account_circle: 0xe853,
};

/** Android's default tab icon: the outlined Material symbol, as the router's `md` icon draws it. */
export const outlineSymbols = {
  getImageSource: (name: string, px: number, color: string) =>
    unstable_getMaterialSymbolSourceAsync(name as never, px, color),
};

/**
 * Android's selected tab icon: the same symbol at the bold weight. expo-symbols 58 has no filled
 * glyphs, so this is F6 requirement 8's bolder icon. A failed render logs why and draws the outline.
 */
export const boldSymbols = {
  getImageSource: async (name: string, px: number, color: string) => {
    try {
      const glyph = MD_GLYPHS[name];
      if (glyph === undefined) throw new Error(`no code point for "${name}"`);
      await loadAsync({ [bold.name]: bold.font });
      return await renderToImageAsync(String.fromCharCode(glyph), {
        fontFamily: bold.name,
        size: px,
        color,
        lineHeight: px,
      });
    } catch (cause) {
      console.error(
        `Tab icon "${name}": the bold symbol didn't render, drawing the outline`,
        cause,
      );
      return outlineSymbols.getImageSource(name, px, color);
    }
  },
};
