import { createFont, isWeb } from 'tamagui';
import { v4BodyFont, v4HeadingLetterSpacing } from '../config-v4-values';
import { TYPE_PLATFORM } from './type-platform';
import { TYPE_SCALE, type TypeRole } from './type-scale';

export { DISPLAY_FONT_ASSETS } from './display-assets';
export { TYPE_PLATFORM } from './type-platform';
export { TYPE_ROLES, TYPE_SCALE, urduMetrics } from './type-scale';
export type { RoleSpec, TypePlatform, TypeRole } from './type-scale';

/**
 * Cross-platform font faces.
 * Web: CSS vars from @gymos/ui/fonts.css (Fontsource Inter).
 * Native: loaded by apps/mobile/src/mobile-providers.tsx under these face names.
 */
const interFace = {
  400: { normal: 'Inter' },
  500: { normal: 'Inter-Medium' },
  600: { normal: 'Inter-SemiBold' },
  700: { normal: 'Inter-Bold' },
  800: { normal: 'Inter-ExtraBold' },
  bold: { normal: 'Inter-Bold' },
} as const;

const familyWeb = 'var(--font-sans), Inter, ui-sans-serif, system-ui, sans-serif';
const familyNative = 'Inter';

const size = (role: TypeRole) => TYPE_SCALE[role][TYPE_PLATFORM][0];
const leading = (role: TypeRole) => TYPE_SCALE[role][TYPE_PLATFORM][1];
const byRole = <T>(pick: (role: TypeRole) => T): Record<TypeRole, T> => ({
  displayHero: pick('displayHero'),
  displayTitle: pick('displayTitle'),
  title: pick('title'),
  headline: pick('headline'),
  body: pick('body'),
  bodyStrong: pick('bodyStrong'),
  label: pick('label'),
  chip: pick('chip'),
  caption: pick('caption'),
  input: pick('input'),
  statLarge: pick('statLarge'),
  statMedium: pick('statMedium'),
  data: pick('data'),
});

// Today's named tokens, pointed at the role scale, so screens move to it through these aliases.
const legacy = <T>(pick: (role: TypeRole) => T) => ({
  displayLarge: pick('displayTitle'),
  bodyDefault: pick('body'),
  bodyMedium: pick('bodyStrong'),
  captionDefault: pick('caption'),
  captionMedium: pick('caption'),
});

const uiSizes = { ...v4BodyFont.size, ...byRole(size), ...legacy(size) };
const uiLineHeights = { ...v4BodyFont.lineHeight, ...byRole(leading), ...legacy(leading) };
const uiWeights = {
  ...v4BodyFont.weight,
  ...byRole((role) => TYPE_SCALE[role].weight),
  ...legacy((role) => TYPE_SCALE[role].weight),
  captionMedium: '500',
};

export const headingFont = createFont({
  family: isWeb ? familyWeb : familyNative,
  size: uiSizes,
  lineHeight: uiLineHeights,
  weight: uiWeights,
  letterSpacing: v4HeadingLetterSpacing,
  face: interFace,
});

export const bodyFont = createFont({
  family: isWeb ? familyWeb : familyNative,
  size: uiSizes,
  lineHeight: uiLineHeights,
  weight: uiWeights,
  letterSpacing: v4BodyFont.letterSpacing,
  face: interFace,
});

/**
 * Roboto Mono retired (T8). `mono` stays as a name for today's number styles and now sets Inter; the
 * tabular roles add tabular figures. Its old size names point at the stat and data roles.
 */
const monoAlias = <T>(pick: (role: TypeRole) => T) => ({
  caption: pick('caption'),
  body: pick('data'),
  statMd: pick('statMedium'),
  statLg: pick('statLarge'),
  display: pick('displayHero'),
});

export const monoFont = createFont({
  family: isWeb ? familyWeb : familyNative,
  size: { ...v4BodyFont.size, ...monoAlias(size) },
  lineHeight: { ...v4BodyFont.lineHeight, ...monoAlias(leading) },
  weight: { ...v4BodyFont.weight, ...monoAlias((role) => TYPE_SCALE[role].weight) },
  letterSpacing: v4BodyFont.letterSpacing,
  face: interFace,
});

/**
 * Archivo expanded for display and hero numbers: width 112 (`display`) and 125 (`displayWide`), weight 700.
 * Native: the two static files in this folder (display-assets.native.ts), loaded by the font gate.
 * Web: the families below, which the @font-face rules in fonts.web.css pin to each width of the variable
 * font (@fontsource-variable/archivo).
 */
const displayFont = (width: 112 | 125) => {
  const native = `archivo-wdth${width}-700`;
  return createFont({
    family: isWeb
      ? `"${width === 125 ? 'Archivo Expanded' : 'Archivo SemiExpanded'}", ${familyWeb}`
      : native,
    size: { ...v4BodyFont.size, ...byRole(size) },
    lineHeight: { ...v4BodyFont.lineHeight, ...byRole(leading) },
    weight: { ...v4BodyFont.weight, ...byRole(() => '700') },
    letterSpacing: byRole((role) => (TYPE_SCALE[role].tracking ?? 0) * size(role)),
    face: { 700: { normal: native }, bold: { normal: native } },
  });
};

export const fonts = {
  heading: headingFont,
  body: bodyFont,
  mono: monoFont,
  display: displayFont(112),
  displayWide: displayFont(125),
};
