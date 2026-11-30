import expanded from './ArchivoExpanded-Bold.ttf';
import semiExpanded from './ArchivoSemiExpanded-Bold.ttf';

/**
 * Archivo's static instances for native, weight 700 at width 112 (SemiExpanded) and 125 (Expanded), from
 * Omnibus-Type/Archivo (OFL-1.1). The keys are the face names `display` and `displayWide` use.
 */
export const DISPLAY_FONT_ASSETS: Readonly<Record<string, number>> = {
  'ArchivoSemiExpanded-Bold': semiExpanded,
  'ArchivoExpanded-Bold': expanded,
};
