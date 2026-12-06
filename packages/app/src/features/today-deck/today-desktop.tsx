'use client';

import { View } from 'react-native';
import { GLASS_DECK_COLORS } from '@gymos/ui';
import { TodayActions } from './today-actions';
import { KIND_COPY } from './today-deck-copy';
import type { DeckClient } from './today-deck-data';
import { TodayDetail } from './today-detail';
import { TodayFilters } from './today-filters';
import { TodayHeader } from './today-header';
import { TodayRail } from './today-rail';
import { TodayStage } from './today-stage';
import { TodayWeek } from './today-week';
import type { TodayScreenModel } from './use-today-screen';

// The pane holds only what the front does not say; with none of it the pane is not drawn (prototype `.detail:empty`).
const hasDetail = (c: DeckClient | null, loading: boolean) =>
  loading ||
  (c !== null && (c.weighIns.length > 0 || c.earlierNotes.length > 0 || c.plan !== null));

/**
 * Desktop (design.md 2.3, 2.4): the header, filters and list on the left; the stack and its buttons in the
 * middle; the week and the top client's detail on the right.
 */
export const TodayDesktop = ({ m, date }: { m: TodayScreenModel; date: string }) => {
  const { layout } = m;
  const c = GLASS_DECK_COLORS[m.theme];
  const { pad, cols } = layout;
  const hero = m.mode === 'cleared' && m.ring.at === 'hero';
  return (
    <View
      style={{
        flex: 1,
        flexDirection: 'row',
        gap: cols.gap,
        paddingTop: pad.top,
        paddingBottom: pad.bottom,
        paddingStart: pad.start,
        paddingEnd: pad.end,
      }}
    >
      <View style={{ width: cols.start, minHeight: 0 }}>
        <TodayHeader bp={layout.bp} c={c} offline={m.offline} date={date} />
        {m.failed ? null : (
          <>
            <TodayFilters
              value={m.deck?.filter ?? 'all'}
              counts={m.counts}
              phone={false}
              onChange={m.filter}
            />
            <TodayRail
              clients={m.deck === null ? null : m.visible}
              done={m.deck?.done ?? new Set()}
              current={m.top?.id ?? null}
              waiting={m.waiting}
              viewportHeight={layout.height}
              look={m.look}
              onJump={m.jump}
            />
          </>
        )}
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ height: hero || m.failed ? '100%' : layout.top + layout.ch }}>
          <TodayStage m={m} />
        </View>
        {m.failed || hero ? null : (
          <View style={{ width: layout.cardWidth, alignSelf: 'center' }}>
            <TodayActions
              action={m.top === null ? null : KIND_COPY[m.top.kind].action}
              loading={m.loading}
              canSkip={m.queue.length > 1}
              phone={false}
              reduced={m.reduced}
              skipRef={m.refs.skipButton}
              goRef={m.refs.goButton}
              onSkip={() => m.skip()}
              onGo={m.act}
            />
          </View>
        )}
      </View>
      <View style={{ width: cols.end, minHeight: 0 }}>
        {m.week === null || hero || m.failed ? null : (
          <View style={{ opacity: m.mode === 'emptyFilter' ? 0 : 1 }}>
            <TodayWeek
              week={m.week}
              done={m.shownDone}
              bump={m.bump}
              ready={m.counting}
              bp={layout.bp}
              tiny={false}
              look={m.look}
              c={c}
              ringRef={m.refs.ringEl}
            />
          </View>
        )}
        {m.failed || hero || !hasDetail(m.top, m.loading) ? null : (
          <TodayDetail client={m.top} loading={m.loading} bp={layout.bp} reduced={m.reduced} />
        )}
      </View>
    </View>
  );
};
