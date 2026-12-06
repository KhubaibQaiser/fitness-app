import type { TextStyle } from 'react-native';
import { gdTextStyle, type GdBreakpoint, type GdTypeRole } from '@gymos/ui';

/**
 * A type role as a React Native text style. The doc's weight 650 is a point on the variable fonts' axis, a
 * string React Native's `fontWeight` type does not list; web writes it through, native draws it at the
 * O217 substitute cut (`GD_NATIVE_650_SUBSTITUTE` in `font-family.native.ts`).
 */
export const gdText = (role: GdTypeRole, breakpoint: GdBreakpoint, alt = false): TextStyle =>
  gdTextStyle(role, breakpoint, alt) as unknown as TextStyle;
