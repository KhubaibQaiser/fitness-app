'use client';

import { ScrollView, View, type ViewStyle } from 'react-native';
import { View as Box } from 'tamagui';
import { InboxEnd } from './inbox-end';
import { InboxHead } from './inbox-head';
import { InboxNote } from './inbox-note';
import { InboxOfflineFold } from './inbox-offline-fold';
import { InboxPlate } from './inbox-plate';
import { InboxTray } from './inbox-tray';
import { INBOX_STYLE_HREF, inboxRingClass, inboxWebCss } from './inbox-web-css';
import type { InboxScreenModel } from './use-inbox-screen';

// Web: the list does not chain its overscroll to the page (design.md 3.1); not a React Native style.
const CONTAIN = { overscrollBehavior: 'contain' } as unknown as ViewStyle;

/**
 * The Inbox column (design.md 3.1, 3.2, 4): one scroller holding the head (it scrolls away), the offline pill's
 * row, the filter plate (which pins at the top) and the tray, its end line or a note. Phone: 16 px gutters, 12
 * under the safe area, clear of the dock at the bottom. Desktop: at the sidebar shell's content edge, 680 wide.
 */
export const InboxColumn = ({ m }: { m: InboxScreenModel }) => {
  const { layout } = m;
  return (
    <Box
      ref={m.refs.column as never}
      className={inboxRingClass(m.theme)}
      style={{
        position: 'absolute',
        top: layout.top,
        start: layout.start,
        width: layout.width,
        bottom: 0,
      }}
    >
      <style href={INBOX_STYLE_HREF} precedence="default">
        {inboxWebCss()}
      </style>
      <ScrollView
        ref={m.refs.scroller}
        onScroll={m.onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        stickyHeaderIndices={m.plate ? [2] : []}
        style={[
          { flex: 1 },
          m.desktop ? null : { borderTopStartRadius: 24, borderTopEndRadius: 24 },
          CONTAIN,
        ]}
        contentContainerStyle={{ paddingBottom: layout.padBottom }}
      >
        <InboxHead layout={layout} theme={m.theme} />
        <InboxOfflineFold
          offline={m.offline}
          height={m.offline ? m.offlineHeight : 0}
          gap={layout.offlineGap}
          reduced={m.reduced}
        />
        {m.plate ? <InboxPlate m={m} /> : null}
        <View>
          <InboxTray m={m} />
          {m.end ? <InboxEnd theme={m.theme} /> : null}
          {m.note === null ? null : <InboxNote m={m} note={m.note} />}
        </View>
      </ScrollView>
    </Box>
  );
};
