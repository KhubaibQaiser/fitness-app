import Animated from 'react-native-reanimated';
import { GLASS_DECK_COLORS } from '../colors';
import { GD_LIST, gdRowHeight } from '../gd-list-logic';
import { GlassDeckRecipe } from '../glass-deck-recipe/glass-deck-recipe';
import { useGlassDeckMode } from '../use-glass-deck-mode';
import type { GdFocusLensProps } from './gd-focus-lens-props';
import { useGdLens } from './use-gd-lens.native';

/** Native focus lens (shared design.md 9.16). Web: `gd-focus-lens.tsx`. */
export const GdFocusLens = (props: GdFocusLensProps) => {
  const style = useGdLens(props);
  const { lift } = GD_LIST.lens;
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          position: 'absolute',
          top: GD_LIST.tray.padY,
          start: GD_LIST.tray.padX,
          end: GD_LIST.tray.padX,
          height: gdRowHeight(props.layout),
          borderRadius: GD_LIST.lens.radius,
          boxShadow: [
            {
              offsetX: lift.x,
              offsetY: lift.y,
              blurRadius: lift.blur,
              spreadDistance: lift.spread,
              color: GLASS_DECK_COLORS[useGlassDeckMode()].liftSh,
            },
          ],
        },
        style,
      ]}
    >
      <GlassDeckRecipe
        recipe="thumb"
        radius={GD_LIST.lens.radius}
        style={{ position: 'absolute', inset: 0 }}
      />
    </Animated.View>
  );
};
