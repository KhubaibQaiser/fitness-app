'use client';

import { View } from 'tamagui';
import { useReducedMotion } from '../motion/use-reduced-motion';
import { GLASS_DECK_COLORS } from './colors';
import type { GdFocusLensProps } from './gd-focus-lens-props';
import { GD_LIST, gdRowHeight } from './gd-list-logic';
import { GD_PARTS_STYLE_HREF, gdPartsWebCss } from './gd-parts-web-css';
import { GlassDeckRecipe } from './glass-deck-recipe';
import { shadowCss } from './shadows';
import { useGdLensMove } from './use-gd-lens-move';
import { useGlassDeckMode } from './use-glass-deck-mode';

/**
 * Web focus lens (shared design.md 9.16): one raised plate of milk glass (the thumb recipe) under the row in
 * focus, first child of the tray. It travels by `transform` over 390 ms on the control spring and fades by
 * `opacity` over 240 ms; a far move or a first appearance cuts (opacity only). Reduced motion cuts and fades in 120 ms.
 */
export const GdFocusLens = ({ index, layout, viewportHeight }: GdFocusLensProps) => {
  const mode = useGlassDeckMode();
  const reduced = useReducedMotion();
  const move = useGdLensMove(index, layout, viewportHeight);
  const h = gdRowHeight(layout);
  const { lift } = GD_LIST.lens;
  return (
    <View
      className={`${move === 'spring' ? 'gd-lens' : 'gd-lens-cut'}${reduced ? ' gd-rm' : ''}`}
      pointerEvents="none"
      aria-hidden
      style={{
        position: 'absolute',
        top: GD_LIST.tray.padY,
        start: GD_LIST.tray.padX,
        end: GD_LIST.tray.padX,
        height: h,
        opacity: index === null ? 0 : 1,
        transform: [{ translateY: (index ?? 0) * h }],
        boxShadow: shadowCss({
          x: lift.x,
          y: lift.y,
          blur: lift.blur,
          spread: lift.spread,
          color: GLASS_DECK_COLORS[mode].liftSh,
        }),
      }}
    >
      <style href={GD_PARTS_STYLE_HREF} precedence="default">
        {gdPartsWebCss()}
      </style>
      <GlassDeckRecipe
        recipe="thumb"
        radius={GD_LIST.lens.radius}
        style={{ position: 'absolute', inset: 0 }}
      />
    </View>
  );
};
