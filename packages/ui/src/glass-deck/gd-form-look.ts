import type { BoxShadowValue } from 'react-native';
import { GD_FORM } from './gd-form-spec';
import { wellRecipe } from './glass-spec';
import type { GlassDeckMode } from './mode';
import { insetRing } from './native-styles';

/**
 * The field well's shadow (9.11): the well's own three layers, with the soft error edge on top of them when
 * `edge` is given. CSS string for the web.
 */
export const gdWellShadowCss = (mode: GlassDeckMode, edge?: string): string => {
  const w = wellRecipe(mode);
  const t = w.topShadow;
  return [
    ...(edge === undefined ? [] : [`inset 0 0 0 1px ${edge}`]),
    `inset 0 ${t.y}px ${t.blur}px ${t.spread}px ${t.color}`,
    `inset 0 -1px 0 ${w.bottomLight}`,
    `0 1px 0 ${w.lip}`,
  ].join(', ');
};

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
