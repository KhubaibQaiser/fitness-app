'use client';

import { forwardRef } from 'react';
import { Pressable, View } from 'react-native';
import { GdIcon, GLASS_TINTS, type GlassDeckColors, type GlassDeckMode } from '@gymos/ui';
import { turnName } from './today-deck-copy';
import type { ViewHandle } from './today-view-handle';

export type TodayTurnButtonProps = {
  name: string;
  /** On the back it turns back to the summary. */
  back: boolean;
  c: GlassDeckColors;
  mode: GlassDeckMode;
  disabled: boolean;
  onPress: () => void;
};

/**
 * The turn button (design.md 3.8, phone): a 44 by 44 target 12 px past the strip's end, holding a 28 px
 * round seat on `field` with the thumb's edges and the `turn` glyph in `ink-2`, 4 from the top.
 */
export const TodayTurnButton = forwardRef<ViewHandle, TodayTurnButtonProps>(
  ({ name, back, c, mode, disabled, onPress }, ref) => (
    <Pressable
      ref={ref}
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
      }}
    >
      <View
        style={{
          width: 28,
          height: 28,
          borderRadius: 14,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: GLASS_TINTS[mode].field,
          boxShadow: `inset 0 1px 0 ${c.edgeLo}, inset 0 0 0 1px ${c.edge}`,
        }}
      >
        <GdIcon name="turn" use="kind" color={c.ink2} />
      </View>
    </Pressable>
  ),
);
TodayTurnButton.displayName = 'TodayTurnButton';
