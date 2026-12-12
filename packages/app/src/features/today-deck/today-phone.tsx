'use client';

import { View } from 'react-native';
import { GLASS_DECK_COLORS } from '@gymos/ui';
import { TodayActions } from './today-actions';
import { KIND_COPY } from './today-deck-copy';
import { TodayFilters } from './today-filters';
import { TodayHeader } from './today-header';
import { TodayStage } from './today-stage';
import { TodayTokens } from './today-tokens';
import { TodayWeek } from './today-week';
import { TodayWeekIn } from './today-week-in';
import type { TodayScreenModel } from './use-today-screen';

/** Phone (design.md 2.1): header and week, filters, tokens, the stage, then Skip and the primary. */
export const TodayPhone = ({ m, date }: { m: TodayScreenModel; date: string }) => {
  const { layout } = m;
  const c = GLASS_DECK_COLORS[m.theme];
  const emptyFilter = m.mode === 'emptyFilter';
  return (
    <View
      style={{
        flex: 1,
        width: layout.width,
        alignSelf: 'center',
        paddingTop: layout.pad.top,
        paddingBottom: layout.pad.bottom,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <TodayHeader bp={layout.bp} c={c} offline={m.offline} date={date} />
        {/* No ring while loading (O236): the week fades in when the answer has one; the title keeps its 56. */}
        {m.week === null || m.ring.at === 'hero' || m.failed ? null : (
          <TodayWeekIn reduced={m.reduced}>
            <TodayWeek
              week={m.week}
              done={m.shownDone}
              bump={m.bump}
              ready={m.counting}
              form="phone"
              tiny={layout.tiny}
              narrow={layout.narrow}
              look={m.look}
              c={c}
              ringRef={m.refs.ringEl}
              textRef={m.refs.ringText}
            />
          </TodayWeekIn>
        )}
      </View>
      {m.failed ? null : (
        <>
          <TodayFilters
            value={m.deck?.filter ?? 'all'}
            counts={m.counts}
            bp={layout.bp}
            loading={m.loading}
            onChange={m.filter}
          />
          <View style={{ opacity: emptyFilter ? 0 : 1 }} aria-hidden={emptyFilter}>
            <TodayTokens
              clients={m.deck === null ? null : m.visible}
              done={m.deck?.done ?? new Set()}
              current={m.top?.id ?? null}
              pop={m.pop}
              waiting={m.waiting}
              look={m.look}
              mode={m.theme}
              reduced={m.reduced}
              register={m.registerToken}
              quiet={m.ring.at === 'hero'}
              onJump={m.jump}
              openClients={() => m.navigate('/clients')}
            />
          </View>
        </>
      )}
      <TodayStage m={m} />
      {m.failed ? null : (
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
  );
};
