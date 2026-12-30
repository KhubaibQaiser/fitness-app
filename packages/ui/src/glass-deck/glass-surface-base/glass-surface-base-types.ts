import type { ReactNode } from 'react';
import type { ViewStyle } from 'react-native';
import type { GlassLook } from '../../glass/rules';
import type { GlassDepth, GlassTintKey } from '../glass-spec';

export type GlassSurfaceBaseProps = {
  depth: GlassDepth;
  /** The look now, from `glassDeckLook`; the web stylesheet also falls back on its own (`@supports`, media). */
  look: GlassLook;
  /** `g1` for the dock, `gd2` for the card two back, `g2f` for a turning card. */
  tint?: Extract<GlassTintKey, 'g1' | 'gd2' | 'g2f'> | undefined;
  radius: number;
  ring?: { color: string; width: number } | undefined;
  /** Native only: the live blur, drawn behind the tint. The web blurs in CSS and ignores it. */
  behind?: ReactNode;
  children?: ReactNode;
  /** Web: a screen's own classes beside `gd-glass` (Tools' panes take their layout from its stylesheet). */
  className?: string | undefined;
  /** Layout: size, position, margin. The surface owns its radius, fill and shadow. */
  style?: ViewStyle;
};
