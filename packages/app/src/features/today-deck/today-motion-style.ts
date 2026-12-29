import type { ViewStyle } from 'react-native';
import { cssBezier, GD_BEZIER, GD_MS, gdSpringEasing } from '@gymos/ui';

const card = cssBezier(GD_BEZIER.card);
const ease = cssBezier(GD_BEZIER.ease);
const out = cssBezier(GD_BEZIER.out);
const reducedFade = `opacity ${GD_MS.reduced}ms linear`;

/**
 * Web transitions of the Today screen (design.md 3.5, 3.10, 4.3, 5), as React Native Web style values.
 * Components set end values and these say how they move. Reduced motion (shared 10.6) keeps 120 ms fades.
 */
const T = {
  /** Depth on the card spring, opacity over 240 ms (3.5). */
  card: `transform ${GD_MS.card}ms ${card},opacity ${GD_MS.move}ms ${ease}`,
  fly: 'transform 360ms cubic-bezier(.55,-.15,.75,.3),opacity 360ms cubic-bezier(.7,0,1,1)',
  fade: `opacity ${GD_MS.move}ms ${ease}`,
  /** The stage light crossfades over 500 ms `linear` (3.5). */
  light: 'opacity 500ms linear',
  /** The light's place: it follows the drag and returns on the card spring. */
  need: `transform ${GD_MS.card}ms ${card}`,
  stamp: `transform 300ms ${card},opacity ${GD_MS.press}ms ${ease}`,
  check: `stroke-dashoffset 240ms ${out} 60ms`,
  sweep: 'transform 520ms cubic-bezier(.4,0,.2,1)',
  /** The swells and the rising hero text ride the control spring curve (3.10, 4.3). */
  swell: () => `transform ${GD_MS.release}ms ${gdSpringEasing('control')}`,
  rise: () =>
    `opacity ${GD_MS.move}ms ${ease},transform ${GD_MS.ui}ms ${gdSpringEasing('control')}`,
  cursor: () =>
    `transform ${GD_MS.ui}ms ${gdSpringEasing('control')},width ${GD_MS.ui}ms ${gdSpringEasing('control')},opacity ${GD_MS.move}ms ${ease}`,
  veil: 'opacity 500ms linear',
} as const;

export type TodayTransition = keyof typeof T;

export const transitionCss = (name: TodayTransition, reduced: boolean): string => {
  if (reduced) return reducedFade;
  const v = T[name];
  return typeof v === 'function' ? v() : v;
};

/** A transition as a style; React Native types do not list `transition`, React Native Web applies it. */
export const tr = (
  name: TodayTransition,
  reduced: boolean,
): ViewStyle & { transition: string } => ({ transition: transitionCss(name, reduced) });

/** Web-only style keys React Native does not type. */
export const webStyle = (css: Record<string, string | number>): ViewStyle => css;
