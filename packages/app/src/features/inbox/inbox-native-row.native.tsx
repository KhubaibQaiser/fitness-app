import { memo } from 'react';
import { Pressable, Text, View, type LayoutChangeEvent } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, { type EntryExitAnimationFunction } from 'react-native-reanimated';
import { GD_RADIUS_ROUND, GdAvatarToken, type GdColors, type GlassLook } from '@gymos/ui';
import { GdPressable } from '../../glass-deck/gd-pressable';
import type { InboxNotice } from './inbox-copy';
import { InboxNativeFadeIcon } from './inbox-native-fade-icon.native';
import { INBOX_ROW_SLIDE, inboxLeave } from './inbox-native-motion.native';
import { InboxNativeSeat } from './inbox-native-seat.native';
import { inboxNativeText } from './inbox-native-type.native';
import { useInboxNativeRow } from './use-inbox-native-row.native';

type Props = {
  n: InboxNotice;
  index: number;
  /** How many rows show, for the screen reader's "n of m". */
  count: number;
  c: GdColors;
  look: GlassLook;
  offline: boolean;
  reduced: boolean;
  /** The row's wait before its read move under "mark all" (7.5), ms. */
  delay: number;
  /** The entrance or arrival this row plays when it mounts; null for none (7.1, 7.6). */
  entering: EntryExitAnimationFunction | null;
  /** Stable for the screen's life, so a render of the screen alone draws no row again. */
  onOpen: (n: InboxNotice) => void;
  onMark: (n: InboxNotice) => void;
  onSwipeMark: (n: InboxNotice) => void;
  onSwiped: () => void;
  onDown: (id: string) => void;
  onUp: () => void;
  onBox: (id: string, top: number, height: number) => void;
};

/**
 * One notice on the phone (design.md 5.5 to 5.7, 7.2, 7.4, 7.7; shared 9.28): the disc, the name and time on one
 * line, the status (wrapping) and the action under them, the whole row one button that opens it, the 44 px mark
 * button over its right end (a sibling, not nested), and behind them the swipe's seat. It presses to .98 (a
 * finger after 70 ms) and brings the lens under it. Marked read, the name cuts to the read weight as the move
 * starts (O459) and every colour and the dot change over 240 ms after the row's `delay`; under reduced motion
 * over 120 ms with no wait.
 */
export const InboxNativeRow = memo(function InboxNativeRow(p: Props) {
  const { n, c, reduced } = p;
  const { press, swipe, weightRead, styles, icons } = useInboxNativeRow({
    n,
    c,
    reduced,
    delay: p.delay,
    offline: p.offline,
    onSwipeMark: p.onSwipeMark,
    onSwiped: p.onSwiped,
  });
  const strong = n.family !== 'draft';

  const onLayout = (e: LayoutChangeEvent) =>
    p.onBox(n.id, e.nativeEvent.layout.y, e.nativeEvent.layout.height);

  return (
    <Animated.View
      role="listitem"
      aria-posinset={p.index + 1}
      aria-setsize={p.count}
      onLayout={onLayout}
      {...(p.entering === null ? {} : { entering: p.entering })}
      {...(reduced ? {} : { exiting: inboxLeave, layout: INBOX_ROW_SLIDE })}
      style={{ position: 'relative', borderRadius: 20, overflow: 'hidden' }}
    >
      <InboxNativeSeat pull={swipe.pull} pop={swipe.pop} c={c} reduced={reduced} />
      <GestureDetector gesture={swipe.pan}>
        <Animated.View style={styles.move}>
          <Pressable
            role="button"
            aria-label={n.label}
            onPress={() => p.onOpen(n)}
            onPressIn={(e) => {
              press.pressableProps.onPressIn(e);
              p.onDown(n.id);
            }}
            onPressOut={() => {
              press.pressableProps.onPressOut();
              p.onUp();
            }}
          >
            <Animated.View style={[{ borderRadius: 20 }, press.style]}>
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
                <GdAvatarToken name={n.name} size="row" state="todo" look={p.look} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={{ flexDirection: 'row', gap: 12, justifyContent: 'space-between' }}>
                    <Animated.Text
                      numberOfLines={1}
                      style={[
                        inboxNativeText(16, weightRead ? 500 : 650),
                        { flexShrink: 1 },
                        styles.name,
                      ]}
                    >
                      {n.name}
                    </Animated.Text>
                    <Text numberOfLines={1} style={[inboxNativeText(14, 400), { color: c.ink2 }]}>
                      {n.time}
                    </Text>
                  </View>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'flex-start',
                      gap: 6,
                      paddingEnd: 20,
                    }}
                  >
                    <View style={{ marginTop: 3 }}>
                      <InboxNativeFadeIcon
                        name={n.icon}
                        from={icons.status}
                        to={c.ink2}
                        out={styles.iconOut}
                        into={styles.iconIn}
                      />
                    </View>
                    <Animated.Text
                      style={[
                        inboxNativeText(14, strong ? 500 : 400),
                        { flexShrink: 1, minWidth: 0 },
                        styles.status,
                      ]}
                    >
                      {n.status}
                    </Animated.Text>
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
                    <Animated.Text
                      numberOfLines={1}
                      style={[inboxNativeText(14, 500), styles.action]}
                    >
                      {n.action}
                    </Animated.Text>
                    <InboxNativeFadeIcon
                      name="rightArrow"
                      from={icons.action}
                      to={c.ink2}
                      out={styles.iconOut}
                      into={styles.iconIn}
                    />
                  </View>
                </View>
              </View>
            </Animated.View>
          </Pressable>
          <View
            pointerEvents={n.unread && !p.offline ? 'auto' : 'none'}
            style={{
              position: 'absolute',
              zIndex: 1,
              end: -2,
              top: 22,
              width: 44,
              height: 44,
              opacity: p.offline ? 0.4 : 1,
            }}
          >
            <GdPressable
              role="button"
              aria-label={n.markLabel}
              disabled={!n.unread || p.offline}
              onPress={() => p.onMark(n)}
              contentStyle={{
                width: 44,
                height: 44,
                borderRadius: GD_RADIUS_ROUND,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Animated.View
                style={[
                  { width: 8, height: 8, borderRadius: GD_RADIUS_ROUND, backgroundColor: c.lens },
                  styles.dot,
                ]}
              />
            </GdPressable>
          </View>
        </Animated.View>
      </GestureDetector>
    </Animated.View>
  );
});
