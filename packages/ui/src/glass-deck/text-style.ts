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
