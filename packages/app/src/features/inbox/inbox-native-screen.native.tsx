import { RefreshControl, View } from 'react-native';
import { LayoutAnimationConfig } from 'react-native-reanimated';
import { GD_LIST, GdFarPlate, GlassDeckSky } from '@gymos/ui';
import { GdScreenScroll } from '../../glass-deck/gd-screen-scroll';
import { inboxListLabel } from './inbox-copy';
import { InboxEnd } from './inbox-end';
import { InboxHead } from './inbox-head';
import { INBOX_COLUMN_ID } from './inbox-ids';
import { InboxNativeLabel } from './inbox-native-label.native';
import { InboxNativeLens } from './inbox-native-lens.native';
import { InboxNativePlate } from './inbox-native-plate.native';
import { InboxNativeRow } from './inbox-native-row.native';
import { InboxNativeTray } from './inbox-native-tray.native';
import { InboxNativeWaitingRow } from './inbox-native-waiting-row.native';
import { InboxNote } from './inbox-note';
import { useInboxNativeScreen } from './use-inbox-native-screen.native';

/**
 * Glass Deck Inbox on iPhone (docs/revamp/design/inbox/design.md), the phone layout at every width (O409): the
 * veiled sky, one scroller holding the head (it scrolls away), the filter plate (pinned at the top once the head
 * has gone), the far-glass tray with its group labels and rows, "The latest 50 notices" or a note. The dock is the
 * shell's. Web: `inbox-screen.tsx`.
 */
export const InboxNativeScreen = ({ visit }: { visit: number }) => {
  const {
    m,
    onOpen,
    onMark,
    onSwipeMark,
    onSwiped,
    onDown,
    onUp,
    onBox,
    enteringOf,
    entranceKey,
    lensBox,
    refreshing,
    refresh,
  } = useInboxNativeScreen(visit);
  const { layout } = m;
  return (
    <View testID={INBOX_COLUMN_ID} style={{ flex: 1, overflow: 'hidden' }}>
      <GlassDeckSky veil="inbox" />
      <GdScreenScroll
        onScroll={m.onScroll}
        scrollEventThrottle={16}
        stickyHeaderIndices={m.plate ? [1] : []}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refresh()}
            tintColor={m.c.ink2}
            progressViewOffset={layout.top}
          />
        }
        contentContainerStyle={{ paddingTop: layout.top, paddingHorizontal: layout.start }}
      >
        <InboxHead layout={layout} c={m.c} />
        {m.plate ? <InboxNativePlate m={m} /> : <View />}
        <View>
          {m.loading ? (
            <GdFarPlate
              look={m.look}
              radius={28}
              style={{
                marginTop: GD_LIST.tray.gapBelowPlate,
                paddingVertical: 8,
                paddingHorizontal: 8,
              }}
            >
              <InboxNativeWaitingRow c={m.c} label />
              {Array.from({ length: layout.waitingRows }, (_, i) => (
                <InboxNativeWaitingRow key={i} c={m.c} />
              ))}
            </GdFarPlate>
          ) : m.drawn.length === 0 ? null : (
            <InboxNativeTray look={m.look} reduced={m.reduced} fading={m.fading}>
              <View
                role="list"
                aria-label={inboxListLabel(m.rowCount)}
                style={{ position: 'relative' }}
              >
                <InboxNativeLens box={lensBox} reduced={m.reduced} />
                {/* A tab return mounts a new set of rows: the old set goes without an exit (the entrance
                    replaces it), which `skipExiting` does when this config unmounts. It takes one host child: with several, Reanimated wraps
                    each in a `skipExiting` config of its own and a single row's exit would be skipped too
                    (https://docs.swmansion.com/react-native-reanimated/docs/layout-animations/layout-animation-config). */}
                <LayoutAnimationConfig key={entranceKey} skipExiting>
                  {/* `collapsable={false}`: Android may flatten a view with no style, and the config reads this view's
                      tag (https://reactnative.dev/docs/view#collapsable). */}
                  <View collapsable={false}>
                    {m.drawn.map((e, position) =>
                      e.type === 'label' ? (
                        <InboxNativeLabel
                          key={e.key}
                          text={e.text}
                          c={m.c}
                          reduced={m.reduced}
                          entering={enteringOf(position)}
                        />
                      ) : (
                        <InboxNativeRow
                          key={e.key}
                          n={e.notice}
                          index={e.index}
                          count={m.rowCount}
                          c={m.c}
                          look={m.look}
                          offline={m.offline}
                          reduced={m.reduced}
                          delay={m.delays.get(e.notice.id) ?? 0}
                          entering={enteringOf(position)}
                          onOpen={onOpen}
                          onMark={onMark}
                          onSwipeMark={onSwipeMark}
                          onSwiped={onSwiped}
                          onDown={onDown}
                          onUp={onUp}
                          onBox={onBox}
                        />
                      ),
                    )}
                  </View>
                </LayoutAnimationConfig>
              </View>
            </InboxNativeTray>
          )}
          {m.end ? <InboxEnd c={m.c} /> : null}
          {m.note === null ? null : <InboxNote m={m} note={m.note} />}
        </View>
      </GdScreenScroll>
    </View>
  );
};
