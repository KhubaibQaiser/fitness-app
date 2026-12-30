import { isWeb } from 'tamagui';
import { GLASS_CLASS, glassWebCss } from '../../glass/web-css';

// The rules over the theme's CSS variables, which follow the `<html>` theme class (ADR-0028 Decision 5.3).
const CSS = glassWebCss((key) => `var(--${key})`);

/**
 * Web sheet glass (F3; kit-wide glass rule: on web only sheets are glass). `GlassSurface` lives in
 * packages/platform, which packages/ui may not import, so the sheet sets the same class and attributes
 * and renders the same stylesheet. The CSS fallbacks (no backdrop-filter, reduced transparency, more
 * contrast) still apply; `solid` is for the full-screen page below 744 px. The mode is not written: the dark
 * rules key on `html.t_dark`.
 */
export const useSheetGlass = (solid: boolean) =>
  isWeb
    ? {
        css: CSS,
        props: {
          className: GLASS_CLASS,
          'data-glass-tier': 'sheet',
          'data-glass-look': solid ? 'solid' : 'glass',
        },
      }
    : null;
