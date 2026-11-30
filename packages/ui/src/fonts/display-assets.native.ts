import wdth112 from './archivo-wdth112-700.ttf';
import wdth125 from './archivo-wdth125-700.ttf';

/**
 * Archivo's static instances for native, weight 700: width 112 (the source's ArchivoSemiExpanded-Bold.ttf)
 * and width 125 (ArchivoExpanded-Bold.ttf), from Omnibus-Type/Archivo (OFL-1.1). The keys are the face
 * names `display` and `displayWide` use.
 */
export const DISPLAY_FONT_ASSETS: Readonly<Record<string, number>> = {
  'archivo-wdth112-700': wdth112,
  'archivo-wdth125-700': wdth125,
};
