'use client';

import { View } from 'react-native';
import { GLASS_DECK_COLORS } from '@gymos/ui';
import { TodayActions } from './today-actions';
import { KIND_COPY } from './today-deck-copy';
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
              bp={layout.bp}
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
      {/* The cleared day's hero spans the middle and end columns at the stage's height (today.html grid-column 2/4). */}
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ height: m.failed ? '100%' : layout.top + layout.ch }}>
          <TodayStage m={m} />
        </View>
        {m.failed || hero ? null : (
          <View style={{ width: layout.cardWidth, alignSelf: 'center' }}>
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
          </View>
        )}
      </View>
      {hero ? null : (
        <View style={{ width: cols.end, minHeight: 0 }}>
          {(m.week === null && !m.loading) || m.failed ? null : (
            <View
              pointerEvents={m.mode === 'emptyFilter' ? 'none' : 'auto'}
              style={[{ opacity: m.mode === 'emptyFilter' ? 0 : 1 }, tr('fade', m.reduced)]}
            >
              <TodayWeek
                week={m.week}
                done={m.shownDone}
                bump={m.bump}
                ready={m.counting}
                bp={layout.bp}
                tiny={false}
                narrow={false}
                look={m.look}
                c={c}
                ringRef={m.refs.ringEl}
                textRef={m.refs.ringText}
              />
            </View>
          )}
          {m.failed || !hasDetail(m.top, m.loading) ? null : (
            <TodayDetail client={m.top} loading={m.loading} bp={layout.bp} reduced={m.reduced} />
          )}
        </View>
      )}
    </View>
  );
};
