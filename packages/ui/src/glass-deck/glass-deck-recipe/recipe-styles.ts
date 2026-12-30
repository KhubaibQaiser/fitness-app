import type { ViewStyle } from 'react-native';
import { insetFieldRecipe, raisedChipRecipe, thumbRecipe, wellRecipe } from '../glass-spec';
import type { GlassDeckMode } from '../mode';
import { boxShadowOf, insetRing, insetTop } from '../native-styles';

export type GlassDeckRecipeName = 'thumb' | 'field' | 'well' | 'chip';

/**
 * The four recipes of shared design.md section 4 as React Native styles. Native `boxShadow` takes inset
 * layers, so the inset edge, the top highlight and the well's lip are the same layers the CSS writes
 * (no gradient strips, which the doc suggested only because it assumed Android had no inset shadow).
 */
export const recipeStyle = (
  recipe: GlassDeckRecipeName,
  mode: GlassDeckMode,
  /** The field's ring: `rule` for inputs, choice and Cancel; `edge` for the desktop token disc. */
  fieldRing: 'rule' | 'edge' = 'rule',
): ViewStyle => {
  switch (recipe) {
    case 'thumb': {
      const r = thumbRecipe(mode);
      return { backgroundColor: r.fill, boxShadow: [insetTop(r.topHighlight), insetRing(r.ring)] };
    }
    case 'field': {
      const r = insetFieldRecipe(mode, fieldRing);
      return { backgroundColor: r.fill, boxShadow: [insetRing(r.ring)] };
    }
    case 'well': {
      const r = wellRecipe(mode);
      return {
        borderRadius: r.radius,
        padding: r.padding,
        backgroundColor: r.fill,
        boxShadow: [
          {
            offsetX: r.topShadow.x,
            offsetY: r.topShadow.y,
            blurRadius: r.topShadow.blur,
            spreadDistance: r.topShadow.spread,
            color: r.topShadow.color,
            inset: true,
          },
          {
            offsetX: 0,
            offsetY: -1,
            blurRadius: 0,
            spreadDistance: 0,
            color: r.bottomLight,
            inset: true,
          },
          { offsetX: 0, offsetY: 1, blurRadius: 0, spreadDistance: 0, color: r.lip },
        ],
      };
    }
    case 'chip': {
      const r = raisedChipRecipe(mode);
      return {
        height: r.height,
        paddingStart: r.paddingStart,
        paddingEnd: r.paddingEnd,
        borderRadius: r.radius,
        backgroundColor: r.fill,
        flexDirection: 'row',
        alignItems: 'center',
        boxShadow: [insetTop(r.topHighlight), insetRing(r.ring), ...boxShadowOf([r.drop])],
      };
    }
    default: {
      const unknown: never = recipe;
      throw new Error(`recipeStyle: unknown recipe ${String(unknown)}`);
    }
  }
};
