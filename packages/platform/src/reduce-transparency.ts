'use client';

import { useSolidBars } from './reduce-transparency-store';

export { SOLID_BARS_KEY, setSolidBars, useSolidBars } from './reduce-transparency-store';

/** The accessibility signals that turn glass solid, as JS sees them. */
export type GlassAccessibility = {
  reduceTransparency: boolean;
  highContrast: boolean;
  solidBars: boolean;
};

/**
 * Web: `prefers-reduced-transparency`, `prefers-contrast: more` and `@supports` are CSS rules in the
 * glass stylesheet (`glassWebCss`), so they hold before hydration and need no listener here. JS
 * reports only the stored "Solid bars" preference. Native: `reduce-transparency.native.ts`.
 */
export const useGlassAccessibility = (): GlassAccessibility => ({
  reduceTransparency: false,
  highContrast: false,
  solidBars: useSolidBars(),
});
