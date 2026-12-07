'use client';

import type { ReactNode } from 'react';
import type { ViewStyle } from 'react-native';
import { View, type ViewProps } from 'tamagui';
import { GD_GLASS_STYLE_HREF, glassDeckWebCss } from './glass-web-css';
import type { GlassDeckRecipeName } from './recipe-styles';
import { useGlassDeckMode } from './use-glass-deck-mode';

export type GlassDeckRecipeProps = {
  recipe: GlassDeckRecipeName;
  /** The field's ring: `rule` for inputs, choice and Cancel; `edge` for the desktop token disc. */
  fieldRing?: 'rule' | 'edge';
  /** The shape's radius in px; the well and chip carry their own. */
  radius?: number;
  children?: ReactNode;
  style?: ViewStyle;
};

/**
 * Web: a thumb, inset field, recessed well or raised chip (shared design.md section 4). The classes and
 * variables are in the glass stylesheet, which React hoists once through `href`.
 */
export const GlassDeckRecipe = ({
  recipe,
  fieldRing = 'rule',
  radius,
  children,
  style,
}: GlassDeckRecipeProps) => (
  <View
    className={`gd-${recipe}`}
    // Tamagui's View is a column and its class beats the stylesheet's inline-flex, so the chip's label
    // would sit on the top line instead of the middle (the native chip is already a row).
    flexDirection={recipe === 'chip' ? 'row' : undefined}
    data-gd-mode={useGlassDeckMode()}
    data-gd-ring={recipe === 'field' ? fieldRing : undefined}
    // The mobile typecheck reads this web file too and its Tamagui style type rejects React Native's
    // `ViewStyle`; this package's own typecheck accepts it, so the lint rule sees the cast as unneeded.
    style={
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion
      (radius === undefined ? style : { borderRadius: radius, ...style }) as ViewProps['style']
    }
  >
    <style href={GD_GLASS_STYLE_HREF} precedence="default">
      {glassDeckWebCss()}
    </style>
    {children}
  </View>
);
