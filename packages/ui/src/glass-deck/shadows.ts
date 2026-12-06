import type { PerMode } from './mode';

/**
 * The two glass shadows (shared design.md section 2.3), as CSS `box-shadow` layers, and the same layers
 * as numbers for native. Light is tinted `rgb(16,48,56)` on purpose; dark is black.
 */
export type ShadowLayer = {
  x: number;
  y: number;
  blur: number;
  spread: number;
  color: string;
};

export type GlassDeckShadow = {
  /** Far glass. */
  shadow: readonly ShadowLayer[];
  /** Mid and near glass. */
  shadowNear: readonly ShadowLayer[];
};

export const GLASS_DECK_SHADOWS: PerMode<GlassDeckShadow> = {
  light: {
    shadow: [
      { x: 0, y: 1, blur: 1, spread: 0, color: 'rgba(16,48,56,.05)' },
      { x: 0, y: 14, blur: 34, spread: -12, color: 'rgba(16,48,56,.24)' },
    ],
    shadowNear: [
      { x: 0, y: 2, blur: 2, spread: 0, color: 'rgba(16,48,56,.06)' },
      { x: 0, y: 30, blur: 70, spread: -18, color: 'rgba(16,48,56,.36)' },
    ],
  },
  dark: {
    shadow: [
      { x: 0, y: 1, blur: 1, spread: 0, color: 'rgba(0,0,0,.22)' },
      { x: 0, y: 14, blur: 34, spread: -10, color: 'rgba(0,0,0,.5)' },
    ],
    shadowNear: [
      { x: 0, y: 2, blur: 2, spread: 0, color: 'rgba(0,0,0,.25)' },
      { x: 0, y: 30, blur: 70, spread: -16, color: 'rgba(0,0,0,.62)' },
    ],
  },
};

/** One layer as a CSS `box-shadow` item. */
export const shadowCss = (l: ShadowLayer): string =>
  `${l.x}px ${l.y}px ${l.blur}px ${l.spread}px ${l.color}`;

/** A shadow as the CSS value the doc writes: layers joined by a comma. */
export const shadowsCss = (layers: readonly ShadowLayer[]): string =>
  layers.map(shadowCss).join(', ');

/**
 * The primary button's two shadow layers (shared design.md 9.2): literal values with no dark override in any
 * of the three prototype files, so one string for both themes.
 */
export const GD_PRIMARY_SHADOW =
  '0 1px 0 rgba(255,255,255,.3) inset, 0 8px 20px -8px rgba(0,0,0,.45)';
