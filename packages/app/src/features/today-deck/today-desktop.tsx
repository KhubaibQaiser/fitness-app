'use client';

import { View } from 'react-native';
import { GdOfflinePill } from '../../glass-deck/gd-offline-pill';
import { gdPageNoteBox } from '../../glass-deck/gd-page-note-box';
import { TodayActions } from './today-actions';
import { ERROR_COPY, KIND_COPY } from './today-deck-copy';
import type { DeckClient } from './today-deck-data';
import { TodayDetail } from './today-detail';
import { TodayFilters } from './today-filters';
import { TodayHeader } from './today-header';
import { tr } from './today-motion-style';
import { TodayRail } from './today-rail';
import { TodayStage } from './today-stage';
import { TodayWeek } from './today-week';
import type { TodayScreenModel } from './use-today-screen';

// The pane shows for the top client even with no earlier weigh-ins, notes or plan: its three wells stay and each says so in one line (design ruling: empty wells say so in one line) instead of the pane hiding.
const hasDetail = (c: DeckClient | null, loading: boolean) => loading || c !== null;

/** The header and tab rows above the panes: the 76 px header, 16, the tabs' 52 (2.5). The panes start 12 under them. */
const HEAD_ROWS = 144;

/**
 * Desktop in the sidebar shell (design.md 2.5, shared 9.33): every column starts where the one before it
 * ends, from the content's left edge. The queue under the page header and the tabs; the card in its own
 * column with Skip and the primary under it; from 1168 the week and the top client's detail, which stops at
 * 400 wide (the rest is open sky). From 1024 to 1167 there are two panes: the week sits beside the title and
 * the card turns over for the detail.
 */
export const TodayDesktop = ({ m, date }: { m: TodayScreenModel; date: string }) => {
  const { layout } = m;
  const { c } = m;
  const { pad, cols } = layout;
  const hero = m.mode === 'cleared' && m.ring.at === 'hero';
  const threePanes = cols.end > 0;
  const week =
    (m.week === null && !m.loading) || m.failed ? null : (
      <View
        pointerEvents={m.mode === 'emptyFilter' ? 'none' : 'auto'}
        style={[{ opacity: m.mode === 'emptyFilter' ? 0 : 1 }, tr('fade', m.reduced)]}
      >
        <TodayWeek
          week={m.week}
          done={m.shownDone}
          bump={m.bump}
          ready={m.counting}
          form={layout.week}
          tiny={false}
          narrow={false}
          look={m.look}
          c={c}
          ringRef={m.refs.ringEl}
          textRef={m.refs.ringText}
        />
      </View>
    );
  const header = <TodayHeader bp={layout.bp} c={c} offline={m.offline} date={date} />;
  const page = {
    flex: 1,
    paddingTop: pad.top,
    paddingBottom: pad.bottom,
    paddingStart: pad.start,
    paddingEnd: pad.end,
  } as const;
  // An error and a cleared day take the whole content area, so their note sits where every page's does,
  // with the title and date at its top left (2.5).
  const noteBox = gdPageNoteBox(pad.start, pad.bottom);
  if (m.failed)
    return (
      <View style={page}>
        {header}
        <View style={noteBox}>
          <TodayStage m={m} />
        </View>
      </View>
    );
  return (
    <View style={[page, { flexDirection: 'row', gap: cols.gap }]}>
      <View style={{ width: cols.start, minHeight: 0 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {header}
          {threePanes || hero ? null : week}
        </View>
        {hero ? null : (
          <>
            <TodayFilters
              value={m.deck?.filter ?? 'all'}
              counts={m.counts}
              bp={layout.bp}
              compact={layout.tabsCompact}
              loading={m.loading}
              onChange={m.filter}
            />
            <TodayRail
              clients={m.deck === null ? null : m.visible}
              done={m.deck?.done ?? new Set()}
              current={m.top?.id ?? null}
              waiting={m.waiting}
              viewportHeight={layout.height}
              look={m.look}
              register={m.registerToken}
              quiet={hero}
              onJump={m.jump}
            />
          </>
        )}
      </View>
      {/* The same element in both shapes, so the stage stays mounted while the day clears under the ring's flight. */}
      <View style={hero ? noteBox : { width: layout.cardWidth }}>
        <View style={hero ? { flex: 1 } : { height: layout.top + layout.ch }}>
          <TodayStage m={m} />
        </View>
        {hero ? null : (
          <TodayActions
            action={m.top === null ? null : KIND_COPY[m.top.kind].action}
            loading={m.loading}
            bp={layout.bp}
            reduced={m.reduced}
            skipRef={m.refs.skipButton}
            goRef={m.refs.goButton}
            onSkip={() => m.skip()}
            onGo={m.act}
          />
        )}
      </View>
      {hero || !threePanes ? null : (
        <View style={{ width: cols.end, minHeight: 0 }}>
          <View style={{ height: HEAD_ROWS, alignItems: 'flex-start' }}>{week}</View>
          {hasDetail(m.top, m.loading) ? (
            <TodayDetail client={m.top} loading={m.loading} bp={layout.bp} reduced={m.reduced} />
          ) : null}
        </View>
      )}
      {m.offline ? (
        // Level with the title, over the card's column, so going offline moves nothing (2.5).
        <GdOfflinePill
          words={ERROR_COPY.offline}
          style={{
            position: 'absolute',
            top: pad.top,
            start: pad.start + cols.start + cols.gap,
            maxWidth: layout.cardWidth,
          }}
        />
      ) : null}
    </View>
  );
};
