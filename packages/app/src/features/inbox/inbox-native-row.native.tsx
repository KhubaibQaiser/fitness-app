import { memo } from 'react';
import { Text, View } from 'react-native';
import { GD_RADIUS_ROUND, GdAvatarToken, GdIcon, type GdColors, type GlassLook } from '@gymos/ui';
import { GdPressable } from '../../glass-deck/gd-pressable';
import type { InboxNotice } from './inbox-copy';
import { inboxNativeText } from './inbox-native-type.native';

type Props = {
  n: InboxNotice;
  index: number;
  /** How many rows show, for the screen reader's "n of m". */
  count: number;
  c: GdColors;
  look: GlassLook;
  offline: boolean;
  /** Stable for the screen's life, so a render of the screen alone draws no row again. */
  onOpen: (n: InboxNotice) => void;
  onMark: (n: InboxNotice) => void;
};

/**
 * One notice on the phone (design.md 5.5, 5.6, shared 9.28), the web `InboxRow` on its own inputs: the disc, the
 * name and time on one line, the status (wrapping) and the action under them, the whole row one button that opens
 * it, and the 44 px mark button over its right end (a sibling, not nested). Unread and read differ in colour
 * and weight. The press lens, the swipe and the read move are I4.
 */
export const InboxNativeRow = memo(function InboxNativeRow({
  n,
  index,
  count,
  c,
  look,
  offline,
  onOpen,
  onMark,
}: Props) {
  const strong = n.family !== 'draft';
  const kind = n.family === 'flag' ? c.flag : c.over;
  const statusColor = n.unread && strong ? kind : c.ink2;
  return (
    <View
      role="listitem"
      aria-posinset={index + 1}
      aria-setsize={count}
      style={{ position: 'relative', borderRadius: 20, overflow: 'hidden' }}
    >
      <GdPressable
        role="button"
        aria-label={n.label}
        onPress={() => onOpen(n)}
        contentStyle={{ borderRadius: 20 }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'flex-start',
            gap: 12,
            minHeight: 68,
            paddingVertical: 14,
            paddingStart: 12,
            paddingEnd: 16,
          }}
        >
          <GdAvatarToken name={n.name} size="row" state="todo" look={look} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={{ flexDirection: 'row', gap: 12, justifyContent: 'space-between' }}>
              <Text
                numberOfLines={1}
                style={[
                  inboxNativeText(16, n.unread ? 650 : 500),
                  { color: n.unread ? c.inkSky : c.ink2, flexShrink: 1 },
                ]}
              >
                {n.name}
              </Text>
              <Text numberOfLines={1} style={[inboxNativeText(14, 400), { color: c.ink2 }]}>
                {n.time}
              </Text>
            </View>
            <View
              style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6, paddingEnd: 20 }}
            >
              <View style={{ marginTop: 3 }}>
                <GdIcon name={n.icon} use="listStatus" color={n.unread && strong ? kind : c.ink2} />
              </View>
              <Text
                style={[
                  inboxNativeText(14, strong ? 500 : 400),
                  { color: statusColor, flexShrink: 1, minWidth: 0 },
                ]}
              >
                {n.status}
              </Text>
            </View>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                marginTop: 4,
                alignSelf: 'flex-start',
              }}
            >
              <Text
                numberOfLines={1}
                style={[inboxNativeText(14, 500), { color: n.unread ? c.ink : c.ink2 }]}
              >
                {n.action}
              </Text>
              <GdIcon name="rightArrow" use="listStatus" color={n.unread ? c.ink : c.ink2} />
            </View>
          </View>
        </View>
      </GdPressable>
      {n.unread ? (
        <View
          style={{
            position: 'absolute',
            zIndex: 1,
            end: -2,
            top: 22,
            width: 44,
            height: 44,
            opacity: offline ? 0.4 : 1,
          }}
        >
          <GdPressable
            role="button"
            aria-label={n.markLabel}
            disabled={offline}
            onPress={() => onMark(n)}
            contentStyle={{
              width: 44,
              height: 44,
              borderRadius: GD_RADIUS_ROUND,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <View
              style={{
                width: 28,
                height: 28,
                borderRadius: GD_RADIUS_ROUND,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <View
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: GD_RADIUS_ROUND,
                  backgroundColor: c.lens,
                }}
              />
            </View>
          </GdPressable>
        </View>
      ) : null}
    </View>
  );
});
