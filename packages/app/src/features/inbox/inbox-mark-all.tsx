'use client';

import { Text, View, type ViewStyle } from 'react-native';
import { GdIcon, GLASS_DECK_COLORS, type GlassDeckMode } from '@gymos/ui';
import { GdPressable } from '../../glass-deck/gd-pressable';
import { INBOX_WORDS } from './inbox-copy';
import { inboxText } from './inbox-type';

/**
 * "Mark all read" (design.md 5.3): a text button at the plate's right end, the `check` icon then the words,
 * 36 tall with a 4 px overhang (44 to touch). Shown only while there is an unread notice and the list has
 * loaded, else it fades out over 240 ms and hides; offline .4 with no input.
 */
export const InboxMarkAll = ({
  shown,
  offline,
  size,
  pad,
  gap,
  reduced,
  theme,
  onPress,
}: {
  shown: boolean;
  offline: boolean;
  size: number;
  pad: readonly [number, number];
  gap: number;
  reduced: boolean;
  theme: GlassDeckMode;
  onPress: () => void;
}) => {
  const c = GLASS_DECK_COLORS[theme];
  const ms = reduced ? 120 : 240;
  return (
    // The wrapper carries the fade and the hiding: the press's own transition sits on the button.
    <View
      aria-hidden={!shown}
      style={
        {
          flexShrink: 0,
          opacity: shown ? (offline ? 0.4 : 1) : 0,
          visibility: shown ? 'visible' : 'hidden',
          pointerEvents: shown && !offline ? 'auto' : 'none',
          transition: `opacity ${ms}ms, visibility 0s ${shown ? 0 : ms}ms`,
        } as unknown as ViewStyle
      }
    >
      <GdPressable
        role="button"
        aria-label={INBOX_WORDS.markAll}
        disabled={!shown || offline}
        onPress={onPress}
        hitSlopY={4}
        contentStyle={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: size === 12 ? 4 : gap,
          minHeight: 36,
          paddingStart: pad[0],
          paddingEnd: pad[1],
          borderRadius: 20,
        }}
      >
        <GdIcon name="check" use="kind" color={c.ink} />
        <Text numberOfLines={1} style={[inboxText(size, 500, size), { color: c.ink }]}>
          {INBOX_WORDS.markAll}
        </Text>
      </GdPressable>
    </View>
  );
};
