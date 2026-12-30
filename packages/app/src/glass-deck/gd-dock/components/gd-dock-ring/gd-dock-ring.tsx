import { GD_SIDE_VAR_CSS, gdVar } from '@gymos/ui';

// The navigation's focus ring (shared 9.1, 9.33): 2 px `focus`, 2 px inside the item, on its radius. It
// outweighs the app's global ring, which a style prop cannot (`:focus-visible`). `focus` is the theme's
// variable: one rule serves both (ADR-0028 W1b).
const CSS =
  `[data-gd-nav] [role=button]:focus-visible{outline:2px solid ${gdVar('focus')};outline-offset:-2px}` +
  GD_SIDE_VAR_CSS;

/** Web: the stylesheet for the dock's and the sidebar's focus ring. Native has no focus ring: `.native.tsx`. */
export const GdDockRing = () => (
  <style href="gd-dock" precedence="default">
    {CSS}
  </style>
);
