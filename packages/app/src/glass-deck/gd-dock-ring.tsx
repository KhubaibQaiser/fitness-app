import { GD_SIDE_VAR_CSS, GLASS_DECK_COLORS } from '@gymos/ui';

// The navigation's focus ring (shared 9.1, 9.33): 2 px `focus`, 2 px inside the item, on its radius. It
// outweighs the app's global ring, which a style prop cannot (`:focus-visible`).
const CSS =
  (['light', 'dark'] as const)
    .map(
      (mode) =>
        `[data-gd-nav=${mode}] [role=button]:focus-visible{outline:2px solid ${GLASS_DECK_COLORS[mode].focus};outline-offset:-2px}`,
    )
    .join('') +
  GD_SIDE_VAR_CSS +
  // The compact sidebar's tooltip (9.33): the item's label beside it, on hover and on keyboard focus.
  '[data-gd-tip]:is(:hover,:focus-visible)::after{content:attr(data-gd-tip);position:absolute;inset-inline-start:calc(100% + 18px);top:50%;transform:translateY(-50%);z-index:30;padding:6px 10px;border-radius:8px;white-space:nowrap;font-size:13px;line-height:16px;font-weight:500;pointer-events:none;background:var(--bgRaised);color:var(--fgPrimary);border:1px solid var(--borderControlStrong);box-shadow:0 8px 24px rgba(0,0,0,0.24)}';

/** Web: the stylesheet for the dock's and the sidebar's focus ring. Native has no focus ring: `.native.tsx`. */
export const GdDockRing = () => (
  <style href="gd-dock" precedence="default">
    {CSS}
  </style>
);
