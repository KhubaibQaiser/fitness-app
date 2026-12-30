'use client';

import { View } from 'react-native';
import { KIND_COPY } from '../../today-deck-copy';
import type { TodayScreenModel } from '../../use-today-screen';
import { TodayActions } from '../today-actions/today-actions';
import { TodayFilters } from '../today-filters';
import { TodayHeader } from '../today-header/today-header';
import { TodayStage } from '../today-stage/today-stage';
import { TodayTokens } from '../today-tokens/today-tokens';
import { TodayWeekIn } from '../today-week-in/today-week-in';
import { TodayWeek } from '../today-week/today-week';

/** Phone (design.md 2.1): header and week, filters, tokens, the stage, then Skip and the primary. */
export const TodayPhone = ({ m, date }: { m: TodayScreenModel; date: string }) => {
  const { layout } = m;
  const { c } = m;
  const emptyFilter = m.mode === 'emptyFilter';
  const hero = m.mode === 'cleared' && m.ring.at === 'hero';
  return (
    <View
      style={{
        flex: 1,
        width: layout.width,
        alignSelf: 'center',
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
      {m.failed || hero ? null : (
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
              c={c}
              reduced={m.reduced}
              register={m.registerToken}
              quiet={m.ring.at === 'hero'}
              onJump={m.jump}
              openClients={() => m.navigate('/clients')}
            />
          </View>
        </>
      )}
      {/* Always wrapped, so the stage stays mounted when a cleared day or an error moves it to the page's note box. */}
      <View style={hero || m.failed ? m.noteBox : { flex: 1, minHeight: 0 }}>
        <TodayStage m={m} />
      </View>
      {m.failed ? null : (
        <TodayActions
          action={m.top === null ? null : KIND_COPY[m.top.kind].action}
          loading={m.loading}
          keySkips={m.keySkips}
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
