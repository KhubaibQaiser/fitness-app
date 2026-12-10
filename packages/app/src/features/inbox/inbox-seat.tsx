'use client';

import type { RefObject } from 'react';
import type { ViewStyle } from 'react-native';
import { View as Box } from 'tamagui';
import {
  GD_RADIUS_ROUND,
  GdIcon,
  GLASS_DECK_COLORS,
  GLASS_TINTS,
  type GlassDeckMode,
} from '@gymos/ui';

/**
 * The swipe's seat behind a pulled row (shared 9.28): 28 round, 16 from the row's right, `field` with the seat's
 * edge and an `ink` check; armed, `lens` with an `on-lens` check and no edge (140 ms; 120 under reduced motion).
 */
export const InboxSeat = ({
  opacity,
  scale,
  armed,
  seatRef,
  theme,
  reduced,
}: {
  opacity: number;
  scale: number;
  armed: boolean;
  seatRef: RefObject<HTMLElement | null>;
  theme: GlassDeckMode;
  reduced: boolean;
}) => {
  const c = GLASS_DECK_COLORS[theme];
  const ms = reduced ? 120 : 140;
  return (
    <Box
      ref={seatRef as never}
      aria-hidden
      style={
        {
          position: 'absolute',
          end: 16,
          top: '50%',
          marginTop: -14,
          width: 28,
          height: 28,
          borderRadius: GD_RADIUS_ROUND,
          alignItems: 'center',
          justifyContent: 'center',
          opacity,
          transform: `scale(${scale})`,
          backgroundColor: armed ? c.lens : GLASS_TINTS[theme].field,
          boxShadow: armed ? 'none' : `inset 0 1px 0 ${c.edgeLo}, inset 0 0 0 1px ${c.edge}`,
          transition: `background-color ${ms}ms, box-shadow ${ms}ms`,
        } as unknown as ViewStyle
      }
    >
      <GdIcon name="check" use="kind" color={armed ? c.onLens : c.ink} />
    </Box>
  );
};
