'use client';

import { Pressable, View, type ViewStyle } from 'react-native';
import type { InboxNotice } from '../../inbox-copy';
import { useInboxRow } from '../../use-inbox-row';
import { inboxRowDomId, type InboxScreenModel } from '../../use-inbox-screen';
import { InboxMark } from '../inbox-mark';
import { InboxSeat } from '../inbox-seat';
import { InboxRowContent } from './components/inbox-row-content';

// The row fades out at the tray's edge while pulled (shared 9.28).
const PULLED = {
  maskImage: 'linear-gradient(90deg, transparent, #000 20px)',
  WebkitMaskImage: 'linear-gradient(90deg, transparent, #000 20px)',
} as unknown as ViewStyle;

/**
 * One notice (design.md 5.5 to 5.7, shared 9.28): the whole row one button that opens it, the mark button
 * beside it (not nested), and behind them the swipe's seat. Presses to .98 (a finger after 70 ms); desktop
 * hover fill; Down and Up reach it by its id.
 */
export const InboxRow = ({
  m,
  n,
  index,
  boxRef,
}: {
  m: InboxScreenModel;
  n: InboxNotice;
  index: number;
  boxRef: (node: unknown) => void;
}) => {
  const desktop = m.desktop;
  const { press, swipe, delay } = useInboxRow(m, n);
  const { ref, pressableProps, style, hovered } = press;
  return (
    <View
      ref={boxRef}
      role="listitem"
      aria-posinset={index + 1}
      aria-setsize={m.rowCount}
      {...{ dataSet: { ibxId: n.id } }}
      style={[
        { position: 'relative', borderRadius: 20, overflow: 'hidden' },
        swipe.pull > 0 ? PULLED : null,
      ]}
      onPointerDown={(e) => m.onRowDown(n.id, e.nativeEvent.pointerType)}
      onPointerUp={m.onRowUp}
      onPointerCancel={m.onRowUp}
      onPointerLeave={m.onRowUp}
    >
      {swipe.pull > 0 ? (
        <InboxSeat
          opacity={swipe.seat.opacity}
          scale={swipe.seat.scale}
          armed={swipe.seat.armed}
          seatRef={swipe.seat.ref}
          c={m.c}
          reduced={m.reduced}
        />
      ) : null}
      <View ref={swipe.moving as never} style={swipe.style} {...swipe.handlers}>
        <Pressable
          nativeID={inboxRowDomId(n.id)}
          accessibilityRole="button"
          accessibilityLabel={n.label}
          onPress={() => m.onOpen(n)}
          {...pressableProps}
        >
          <View
            ref={ref as never}
            style={[
              {
                borderRadius: 20,
                backgroundColor: hovered ? m.c.hover : 'transparent',
              },
              style,
            ]}
          >
            <InboxRowContent
              n={n}
              layout={m.layout.list}
              c={m.c}
              look={m.look}
              onLens={m.lens === n.id}
              delay={delay}
              reduced={m.reduced}
            />
          </View>
        </Pressable>
        <InboxMark
          label={n.markLabel}
          unread={n.unread}
          offline={m.offline}
          desktop={desktop}
          delay={delay}
          reduced={m.reduced}
          c={m.c}
          onPress={() => m.onMark(n)}
        />
      </View>
    </View>
  );
};
