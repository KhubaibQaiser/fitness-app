'use client';

import { View } from 'react-native';
import { View as Box } from 'tamagui';
import { GdOfflineFold } from '../../../glass-deck/gd-offline-fold';
import { GdScreenScroll } from '../../../glass-deck/gd-screen-scroll/gd-screen-scroll';
import { INBOX_WORDS } from '../inbox-copy';
import { INBOX_CLASS, INBOX_STYLE_HREF, inboxWebCss } from '../inbox-web-css';
import type { InboxScreenModel } from '../use-inbox-screen';
import { InboxEnd } from './inbox-end';
import { InboxHead } from './inbox-head';
import { InboxNote } from './inbox-note';
import { InboxPlate } from './inbox-plate';
import { InboxTray } from './inbox-tray';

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
      className={INBOX_CLASS}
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
      <GdScreenScroll
        ref={m.refs.scroller}
        onScroll={m.onScroll}
        scrollEventThrottle={16}
        stickyHeaderIndices={m.plate ? [2] : []}
      >
        <InboxHead layout={layout} c={m.c} />
        <GdOfflineFold
          offline={m.offline}
          words={INBOX_WORDS.offline}
          gap={layout.offlineGap}
          reduced={m.reduced}
          onHeight={m.onOfflineHeight}
        />
        {m.plate ? <InboxPlate m={m} /> : null}
        <View>
          <InboxTray m={m} />
          {m.end ? <InboxEnd c={m.c} /> : null}
          {m.note === 'nothing' ? <InboxNote m={m} note={m.note} /> : null}
        </View>
      </GdScreenScroll>
    </Box>
  );
};
