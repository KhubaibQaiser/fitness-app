'use client';

import type { ViewStyle } from 'react-native';
import { View as Box } from 'tamagui';
import { GLASS_DECK_COLORS, GLASS_LENS_FILL, GlassDeckRecipe, type GlassDeckMode } from '@gymos/ui';
import { useInboxLens } from './use-inbox-lens';

/**
 * The phone's lens (design.md 5.8, shared 9.16) under a pressed row, or for 4000 ms after an arrow key: the
 * list's first item, under every row, with its height following the row's. The thumb recipe on the lens fill
 * with a `rule` ring and the lift shadow.
 */
export const InboxLens = ({
  box,
  theme,
  reduced,
}: {
  box: { top: number; height: number } | null;
  theme: GlassDeckMode;
  reduced: boolean;
}) => {
  const c = GLASS_DECK_COLORS[theme];
  const lens = useInboxLens(box, reduced);
  return (
    <Box
      aria-hidden
      pointerEvents="none"
      style={
        {
          position: 'absolute',
          top: 0,
          start: 0,
          end: 0,
          height: lens.height,
          transform: `translateY(${lens.top}px)`,
          opacity: lens.on ? 1 : 0,
          borderRadius: 20,
          boxShadow: `0 10px 24px -14px ${c.liftSh}`,
          transition: lens.transition,
        } as unknown as ViewStyle
      }
    >
      <GlassDeckRecipe
        recipe="thumb"
        radius={20}
        style={{
          position: 'absolute',
          inset: 0,
          backgroundColor: GLASS_LENS_FILL[theme],
          boxShadow: `inset 0 1px 0 ${c.edgeLo}, inset 0 0 0 1px ${c.rule}`,
        }}
      />
    </Box>
  );
};
