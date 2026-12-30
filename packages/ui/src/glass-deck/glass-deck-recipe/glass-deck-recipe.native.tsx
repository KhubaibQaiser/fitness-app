import type { ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import { useGlassDeckMode } from '../use-glass-deck-mode';
import { recipeStyle, type GlassDeckRecipeName } from './recipe-styles';

export type GlassDeckRecipeProps = {
  recipe: GlassDeckRecipeName;
  fieldRing?: 'rule' | 'edge';
  radius?: number;
  children?: ReactNode;
  style?: ViewStyle;
};

/** Native: a thumb, inset field, recessed well or raised chip, in `boxShadow` layers. Web: `glass-deck-recipe.tsx`. */
export const GlassDeckRecipe = ({
  recipe,
  fieldRing = 'rule',
  radius,
  children,
  style,
}: GlassDeckRecipeProps) => (
  <View
    style={[
      recipeStyle(recipe, useGlassDeckMode(), fieldRing),
      radius === undefined ? null : { borderRadius: radius },
      style,
    ]}
  >
    {children}
  </View>
);
