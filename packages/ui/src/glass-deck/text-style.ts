import { gdFontFace } from './font-family';
import {
  GD_TEXT_GROWTH,
  GD_TYPE_ROLES,
  type GdBreakpoint,
  type GdRoleSpec,
  type GdTextStyle,
  type GdTypeRole,
} from './type-roles';

/**
 * A role at a width as a text style. `alt` picks the variant weight the doc names (on, primary,
 * current). Throws where the doc hides the role at that width: a caller must not draw it there.
 */
export const gdTextStyle = (
  role: GdTypeRole,
  breakpoint: GdBreakpoint,
  alt = false,
): GdTextStyle => {
  const spec: GdRoleSpec = GD_TYPE_ROLES[role];
  const metric = spec.metric[breakpoint];
  if (metric === null) throw new Error(`gdTextStyle: ${role} is not drawn at ${breakpoint}`);
  if (alt && spec.weightAlt === undefined)
    throw new Error(`gdTextStyle: ${role} has no alt weight`);
  const face = gdFontFace(
    spec.face,
    alt && spec.weightAlt !== undefined ? spec.weightAlt : spec.weight,
  );
  return {
    ...face,
    fontSize: metric.size,
    lineHeight: metric.line ?? undefined,
    letterSpacing: spec.tracking[breakpoint] * metric.size,
    maxFontSizeMultiplier: GD_TEXT_GROWTH[spec.growth],
  };
};

/**
 * A segmented button's label (9.1): the active one is 650, the others the role's weight. The dock is a
 * segmented control and both prototypes draw its current label at 650, though its row in section 5 names 500 only.
 */
export const gdSegmentLabelStyle = (
  role: GdTypeRole,
  breakpoint: GdBreakpoint,
  active: boolean,
): GdTextStyle => {
  const style = gdTextStyle(role, breakpoint);
  return active ? { ...style, ...gdFontFace(GD_TYPE_ROLES[role].face, 650) } : style;
};
