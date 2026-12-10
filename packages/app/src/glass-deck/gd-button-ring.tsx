import { GLASS_DECK_COLORS } from '@gymos/ui';

// The header button is on the lens colour, so its ring is `on-lens`, 4 px inside (shared 9.2). The button
// writes it, so every screen that uses the header size gets it. It outweighs the app's global ring, which a
// style prop cannot (`:focus-visible`).
export const GD_BUTTON_RING_CSS = (['light', 'dark'] as const)
  .map(
    (mode) =>
      `[data-gd-button-ring=${mode}]:focus-visible{outline:2px solid ${GLASS_DECK_COLORS[mode].onLens};outline-offset:-4px}`,
  )
  .join('');

/** Web: the stylesheet for the header button's focus ring. Native has no focus ring: `.native.tsx`. */
export const GdButtonRing = () => (
  <style href="gd-button" precedence="default">
    {GD_BUTTON_RING_CSS}
  </style>
);
