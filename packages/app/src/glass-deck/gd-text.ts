import type { TextStyle } from 'react-native';
import { gdTextStyle, type GdBreakpoint, type GdTypeRole } from '@gymos/ui';

/**
 * A type role as a React Native text style. The doc's weight 650 is a point on the variable fonts' axis, a
 * string React Native's `fontWeight` type does not list; web writes it through, native throws for it
 * (`font-family.native.ts`, build log section 1, item 3).
 */
export const gdText = (role: GdTypeRole, breakpoint: GdBreakpoint, alt = false): TextStyle =>
  gdTextStyle(role, breakpoint, alt) as unknown as TextStyle;
