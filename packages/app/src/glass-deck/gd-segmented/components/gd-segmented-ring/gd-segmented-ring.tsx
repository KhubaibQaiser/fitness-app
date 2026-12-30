import { gdVar } from '@gymos/ui';

// A segmented control's focus ring (shared 9.1, section 12): 2 px `focus`, 2 px inside the button, on its radius.
// The app's global ring is 2 px outside and square, so a control inside a clip (the phone's quiet tabs) lost its
// edge. It outweighs the global ring, which a style prop cannot (`:focus-visible`). `focus` is the theme's
// variable: one rule serves both (ADR-0028 W1b).
const CSS = `[data-gd-seg] [role=button]:focus-visible{outline:2px solid ${gdVar('focus')};outline-offset:-2px}`;

/** Web: the stylesheet for a segmented control's focus ring. Native has no focus ring: `.native.tsx`. */
export const GdSegmentedRing = () => (
  <style href="gd-segmented" precedence="default">
    {CSS}
  </style>
);
