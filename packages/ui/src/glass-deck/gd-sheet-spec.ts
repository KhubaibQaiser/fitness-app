import { GD_BEZIER, GD_MS, type GdBezier } from './gd-motion';

/** The sheet's numbers (shared design.md 9.6), as data, so the part holds none of its own and `gd-sheet-spec.test.ts` can compare each with the doc. */
export const GD_SHEET = {
  radius: 32,
  /** Near glass, floating; the scrim sits under it. */
  zIndex: 51,
  scrim: { zIndex: 50, ms: GD_MS.move },
  /** Focus moves to the first field this long after opening. */
  focusDelayMs: 60,
  phone: { side: 8, bottom: 8, maxWidth: 504, padding: 24, waitsY: 56, topClear: 32 },
  desktop: { edge: 24, width: 372, widthCompact: 300, padding: 32, waitsX: 40 },
  inside: { fieldGap: 16, buttonGap: 8, buttonsTop: 24 },
} as const;

export type GdSheetLayout = 'phone' | 'compact' | 'desktop';

/** Phone below 1024 (a bottom sheet), then a right-hand panel 300 wide to 1279 and 372 from 1280. */
export const gdSheetLayout = (width: number): GdSheetLayout =>
  width < 1024 ? 'phone' : width < 1280 ? 'compact' : 'desktop';

/**
 * How the sheet moves in (`open`) or out. In: transform 400 ms on `out`, opacity 240 ms. Out: transform 180 ms on the
 * closing curve, opacity 180 ms. Reduced motion (10.6): opacity only, 120 ms, no travel.
 */
export const gdSheetMotion = (
  opening: boolean,
  reduced: boolean,
): { transformMs: number; opacityMs: number; bezier: GdBezier; moves: boolean } =>
  reduced
    ? {
        transformMs: 0,
        opacityMs: GD_MS.reduced,
        bezier: opening ? GD_BEZIER.out : GD_BEZIER.scriptIn,
        moves: false,
      }
    : opening
      ? { transformMs: 400, opacityMs: GD_MS.move, bezier: GD_BEZIER.out, moves: true }
      : { transformMs: 180, opacityMs: 180, bezier: GD_BEZIER.scriptIn, moves: true };
