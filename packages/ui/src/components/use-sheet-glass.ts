import { isWeb, useTheme, useThemeName } from 'tamagui';
import { GLASS_CLASS, glassWebCss, type GlassCssKey } from '../glass/web-css';

/**
 * Web sheet glass (F3; kit-wide glass rule: on web only sheets are glass). `GlassSurface` lives in
 * packages/platform, which packages/ui may not import, so the sheet sets the same class and attributes
 * and renders the same stylesheet. The CSS fallbacks (no backdrop-filter, reduced transparency, more
 * contrast) still apply; `solid` is for the full-screen page below 744 px.
 */
export const useSheetGlass = (solid: boolean) => {
  const theme = useTheme();
  const mode = useThemeName().startsWith('dark') ? 'dark' : 'light';
  if (!isWeb) return null;
  const css = glassWebCss((key: GlassCssKey) => {
    const value: unknown = theme[key]?.get('web');
    if (typeof value !== 'string') throw new Error(`Sheet glass: the theme has no ${key}`);
    return value;
  });
  return {
    css,
    props: {
      className: GLASS_CLASS,
      'data-glass-tier': 'sheet',
      'data-glass-look': solid ? 'solid' : 'glass',
      'data-glass-mode': mode,
    },
  };
};
