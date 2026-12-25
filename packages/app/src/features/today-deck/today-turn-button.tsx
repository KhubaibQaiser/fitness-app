'use client';

import { forwardRef } from 'react';
import { Pressable, View } from 'react-native';
import { GdIcon, type GlassDeckColors } from '@gymos/ui';
import { turnName } from './today-deck-copy';
import { tr } from './today-motion-style';
import type { ViewHandle } from './today-view-handle';

export type TodayTurnButtonProps = {
  name: string;
  /** On the back it turns back to the summary. */
  back: boolean;
  c: GlassDeckColors;
  /** The seat's fill: `field` of the screen's colours. */
  field: string;
  disabled: boolean;
  reduced: boolean;
  onPress: () => void;
};

/**
 * The turn button (design.md 3.8, phone): a 44 by 44 target 12 px past the strip's end, holding a 28 px
 * round seat on `field` with the thumb's edges and the `turn` glyph in `ink-2`, 4 from the top.
 */
export const TodayTurnButton = forwardRef<ViewHandle, TodayTurnButtonProps>(
  ({ name, back, c, field, disabled, reduced, onPress }, ref) => (
    <Pressable
      ref={ref}
      {...{ dataSet: { gdTurn: 'true' } }}
      role="button"
      aria-label={turnName(name, back)}
      disabled={disabled}
      onPress={onPress}
      style={{
        position: 'absolute',
        end: -12,
        top: 0,
        width: 44,
        height: 44,
        alignItems: 'center',
        paddingTop: 4,
        // Shown only on the top card (3.8); a card behind keeps it, disabled and invisible.
        opacity: disabled ? 0 : 1,
        ...tr('fade', reduced),
      }}
    >
      <View
        style={{
          width: 28,
          height: 28,
          borderRadius: 14,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: field,
          boxShadow: `inset 0 1px 0 ${c.edgeLo}, inset 0 0 0 1px ${c.edge}`,
        }}
      >
        <GdIcon name="turn" use="kind" color={c.ink2} />
      </View>
    </Pressable>
  ),
);
TodayTurnButton.displayName = 'TodayTurnButton';
