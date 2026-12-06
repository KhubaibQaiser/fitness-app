import type { GdFace, GdFontFace, GdFontWeight } from './type-roles';

/**
 * The static cuts `@expo-google-fonts/onest` and `@expo-google-fonts/schibsted-grotesk` ship, by the
 * face name each package registers. Both packages ship static files only, so weight 650 has no cut
 * (shared design.md open point 20; `docs/revamp/design/build-log.md`). No substitute weight is picked
 * here: the owner decides how 650 is drawn on iPhone and Android.
 */
const NATIVE_FACES: Readonly<Record<GdFace, Partial<Record<GdFontWeight, string>>>> = {
  ui: { 400: 'Onest_400Regular', 500: 'Onest_500Medium' },
  display: { 500: 'SchibstedGrotesk_500Medium' },
};

/** Native text names the static face instead of setting a weight, so no `fontWeight` is returned. */
export const gdFontFace = (face: GdFace, weight: GdFontWeight): GdFontFace => {
  const fontFamily = NATIVE_FACES[face][weight];
  if (fontFamily === undefined)
    throw new Error(
      `gdFontFace: no native cut of the ${face} face at weight ${weight} (design.md open point 20)`,
    );
  return { fontFamily, fontWeight: undefined };
};
