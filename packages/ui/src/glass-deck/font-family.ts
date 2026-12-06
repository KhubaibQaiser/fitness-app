import type { GdFace, GdFontFace, GdFontWeight } from './type-roles';

/**
 * Font stacks (shared design.md section 5). Onest is `f-ui`, Schibsted Grotesk is `f-display`.
 * Web only: the native twin is `font-family.native.ts`.
 */
export const GD_FONT_STACK: Readonly<Record<GdFace, string>> = {
  ui: '"Onest", system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  display:
    '"Schibsted Grotesk", "Onest", system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif',
};

/** On the web both families are variable fonts, so any weight (650 included) is a point on the axis. */
export const gdFontFace = (face: GdFace, weight: GdFontWeight): GdFontFace => ({
  fontFamily: GD_FONT_STACK[face],
  fontWeight: String(weight),
});
