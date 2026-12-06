import type { GdFace, GdFontFace, GdFontWeight } from './type-roles';

/**
 * Both packages ship static cuts only, so weight 650 has no cut (shared design.md open point 20). The
 * owner's ruling O217: native draws 650 at one substitute cut, 600 or 700, set here. Switch it by changing
 * this one value; apps/mobile/src/use-font-gate.ts loads both cuts so nothing else changes.
 */
export const GD_NATIVE_650_SUBSTITUTE: 600 | 700 = 600;

const CUT_650 = {
  600: { ui: 'Onest_600SemiBold', display: 'SchibstedGrotesk_600SemiBold' },
  700: { ui: 'Onest_700Bold', display: 'SchibstedGrotesk_700Bold' },
} as const;

/**
 * The static cuts `@expo-google-fonts/onest` and `@expo-google-fonts/schibsted-grotesk` ship, by the
 * face name each package registers.
 */
const NATIVE_FACES: Readonly<Record<GdFace, Partial<Record<GdFontWeight, string>>>> = {
  ui: {
    400: 'Onest_400Regular',
    500: 'Onest_500Medium',
    650: CUT_650[GD_NATIVE_650_SUBSTITUTE].ui,
  },
  display: { 500: 'SchibstedGrotesk_500Medium', 650: CUT_650[GD_NATIVE_650_SUBSTITUTE].display },
};

/** Native text names the static face instead of setting a weight, so no `fontWeight` is returned. */
export const gdFontFace = (face: GdFace, weight: GdFontWeight): GdFontFace => {
  const fontFamily = NATIVE_FACES[face][weight];
  if (fontFamily === undefined)
    throw new Error(
      `gdFontFace: no native cut of the ${face} face at weight ${weight} (design.md open point 20, O217)`,
    );
  return { fontFamily, fontWeight: undefined };
};
