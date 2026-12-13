import { gdVar } from '@gymos/ui';

// The header button is on the lens colour, so its ring is `on-lens`, 4 px inside (shared 9.2). The button
// writes it, so every screen that uses the header size gets it. It outweighs the app's global ring, which a
// style prop cannot (`:focus-visible`). `on-lens` is the theme's variable: one rule serves both (ADR-0028 W1b).
export const GD_BUTTON_RING_CSS = `[data-gd-button-ring]:focus-visible{outline:2px solid ${gdVar('onLens')};outline-offset:-4px}`;

/** Web: the stylesheet for the header button's focus ring. Native has no focus ring: `.native.tsx`. */
export const GdButtonRing = () => (
  <style href="gd-button" precedence="default">
    {GD_BUTTON_RING_CSS}
  </style>
);
