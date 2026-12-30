import type { TextStyle } from 'react-native';
import { gdFontFace } from '@gymos/ui';

/**
 * The roster's own small text, which shared section 5 has no role for: the "New client" button (14/20, 500),
 * the order button's word (13/20, 500) and "End of the list" (13/20, 400), as the prototype's CSS writes them.
 */
export const clientsText = (size: 13 | 14, weight: 400 | 500): TextStyle => {
  const { fontFamily, fontWeight } = gdFontFace('ui', weight);
  return {
    fontFamily,
    fontWeight: fontWeight === '400' || fontWeight === '500' ? fontWeight : undefined,
    fontSize: size,
    lineHeight: 20,
  };
};
