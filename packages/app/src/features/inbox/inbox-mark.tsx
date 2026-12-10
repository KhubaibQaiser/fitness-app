'use client';

import { View, type ViewStyle } from 'react-native';
import { View as Box } from 'tamagui';
import { GD_RADIUS_ROUND, GdIcon, GLASS_DECK_COLORS, type GlassDeckMode } from '@gymos/ui';
import { GdPressable } from '../../glass-deck/gd-pressable';

/**
 * The unread mark (design.md 5.6, shared 9.28): an 8 px `lens` dot in a 44 px round button over the row's right
 * end, a sibling of the row's button. Hovered or focused it becomes the round header button's seat with a check
 * (`inbox-web-css.ts`). Read: opacity 0, scale .4, no input, over 240 ms after the row's `delay`. Offline: .4.
 */
export const InboxMark = ({
  label,
  unread,
  offline,
  desktop,
  delay,
  reduced,
  theme,
  onPress,
}: {
  label: string;
  unread: boolean;
  offline: boolean;
  desktop: boolean;
  delay: number;
  reduced: boolean;
  theme: GlassDeckMode;
  onPress: () => void;
}) => {
  const c = GLASS_DECK_COLORS[theme];
  const ms = reduced ? 120 : 240;
  const off = !unread || offline;
  return (
    // The wrapper carries the read and offline look: the press's own transition sits on the button.
    <View
      style={
        {
          position: 'absolute',
          zIndex: 1,
          end: -2,
          top: desktop ? '50%' : 22,
          marginTop: desktop ? -22 : 0,
          width: 44,
          height: 44,
          opacity: unread ? (offline ? 0.4 : 1) : 0,
          scale: unread ? 1 : 0.4,
          pointerEvents: off ? 'none' : 'auto',
          transition: `opacity ${ms}ms ${reduced ? 0 : delay}ms, scale ${ms}ms ${reduced ? 0 : delay}ms`,
        } as unknown as ViewStyle
      }
    >
      <GdPressable
        role="button"
        aria-label={label}
        disabled={off}
        onPress={onPress}
        contentStyle={{
          width: 44,
          height: 44,
          borderRadius: GD_RADIUS_ROUND,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Box
          className="ibx-seat"
          style={{
            width: 28,
            height: 28,
            borderRadius: GD_RADIUS_ROUND,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Box
            className="ibx-dot"
            style={{
              position: 'absolute',
              width: 8,
              height: 8,
              borderRadius: GD_RADIUS_ROUND,
              backgroundColor: c.lens,
            }}
          />
          <Box className="ibx-check" style={{ position: 'absolute' }}>
            <GdIcon name="check" use="kind" color={c.ink} />
          </Box>
        </Box>
      </GdPressable>
    </View>
  );
};
