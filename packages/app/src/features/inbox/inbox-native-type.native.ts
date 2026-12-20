import type { TextStyle } from 'react-native';
import { gdFontFace } from '@gymos/ui';

/**
 * The Inbox's own text sizes on `f-ui` (design.md 5.3 to 5.9) as a native text style: native names the static cut
 * and sets no `fontWeight` (`font-family.native.ts`). Web: `inbox-type.ts`.
 */
export const inboxNativeText = (
  size: number,
  weight: 400 | 500 | 650,
  lineHeight = 20,
): TextStyle => ({
  fontFamily: gdFontFace('ui', weight).fontFamily,
  fontSize: size,
  lineHeight,
});
