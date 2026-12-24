import type { TextProps, TextStyle } from 'react-native';
import type { GdTextStyle } from './type-roles';

/**
 * A role's text style as the props a React Native `Text` takes: the growth cap is a prop, not a style key,
 * and `fontWeight` is a string from the face table that React Native types as a union of literals.
 */
export const gdTextProps = (
  s: GdTextStyle,
  color: string,
): Pick<TextProps, 'style' | 'maxFontSizeMultiplier'> => ({
  maxFontSizeMultiplier: s.maxFontSizeMultiplier,
  style: {
    fontFamily: s.fontFamily,
    fontSize: s.fontSize,
    letterSpacing: s.letterSpacing,
    color,
    ...(s.lineHeight === undefined ? null : { lineHeight: s.lineHeight }),
    ...(s.fontWeight === undefined
      ? null
      : { fontWeight: s.fontWeight as TextStyle['fontWeight'] }),
  },
});

export const GD_UNDERLINE = {
  textDecorationLine: 'underline',
  textDecorationThickness: 1,
  textUnderlineOffset: 4,
} as const;
