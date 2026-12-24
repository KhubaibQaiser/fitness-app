import type { BoxShadowValue } from 'react-native';
import { GLASS_DECK_COLORS } from './colors';
import { GD_FORM } from './gd-form-spec';
import { wellRecipe } from './glass-spec';
import type { GlassDeckMode } from './mode';
import { insetRing } from './native-styles';

/** The three colours of a well's shadow: a mode's tokens, or the web's `var(--gd-…)` of them (`useGdColors`). */
export type GdWellColors = { wellSh: string; wellLo: string; wellLip: string };

export const gdErrorEdgeShadow = (color: string): string => `inset 0 0 0 1px ${color}`;

/**
 * The field well's shadow (9.11): the well's own three layers, with the soft error edge on top of them when
 * `edge` is given. CSS string for the web, in the colours given (the web passes variables, so the string is the
 * same in either theme).
 */
export const gdWellShadowWith = (c: GdWellColors, edge?: string): string => {
  // The layers' sizes are the same in both modes; only their colours differ.
  const t = wellRecipe('light').topShadow;
  return [
    ...(edge === undefined ? [] : [gdErrorEdgeShadow(edge)]),
    `inset 0 ${t.y}px ${t.blur}px ${t.spread}px ${c.wellSh}`,
    `inset 0 -1px 0 ${c.wellLo}`,
    `0 1px 0 ${c.wellLip}`,
  ].join(', ');
};

/** The same, in the colours of one mode. */
export const gdWellShadowCss = (mode: GlassDeckMode, edge?: string): string =>
  gdWellShadowWith(GLASS_DECK_COLORS[mode], edge);

/**
 * The same layers for React Native's `boxShadow`, which has no outline: the focus ring (2 px, drawn inside) is
 * an inset layer on top, then the error edge.
 */
export const gdWellShadowNative = (
  mode: GlassDeckMode,
  { edge, focusRing }: { edge?: string; focusRing?: string } = {},
): BoxShadowValue[] => {
  const w = wellRecipe(mode);
  const t = w.topShadow;
  return [
    ...(focusRing === undefined ? [] : [insetRing(focusRing, GD_FORM.field.focusRing)]),
    ...(edge === undefined ? [] : [insetRing(edge)]),
    {
      offsetX: t.x,
      offsetY: t.y,
      blurRadius: t.blur,
      spreadDistance: t.spread,
      color: t.color,
      inset: true,
    },
    {
      offsetX: 0,
      offsetY: -1,
      blurRadius: 0,
      spreadDistance: 0,
      color: w.bottomLight,
      inset: true,
    },
    { offsetX: 0, offsetY: 1, blurRadius: 0, spreadDistance: 0, color: w.lip },
  ];
};
