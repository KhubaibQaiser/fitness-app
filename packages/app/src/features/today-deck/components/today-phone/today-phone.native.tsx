import { View } from 'react-native';
import { GLASS_DECK_COLORS } from '@gymos/ui';
import { KIND_COPY } from '../../today-deck-copy';
import type { TodayNativeModel } from '../../use-today-screen.native';
import { TodayActions } from '../today-actions/today-actions.native';
import { TodayFilters } from '../today-filters';
import { TodayHeader } from '../today-header/today-header';
import { TodayStage } from '../today-stage/today-stage.native';
import { TodayTokens } from '../today-tokens/today-tokens.native';
import { TodayWeekIn } from '../today-week-in/today-week-in.native';
import { TodayWeek } from '../today-week/today-week.native';

/**
 * Native phone (design.md 2.1): header and week, filters, tokens, the stage, then Skip and the primary,
 * from the top safe area down to the dock's room. Web: `today-phone.tsx`.
 */
export const TodayPhone = ({ m }: { m: TodayNativeModel }) => {
  const { layout } = m;
  const c = GLASS_DECK_COLORS[m.theme];
  const emptyFilter = m.mode === 'emptyFilter';
  return (
    <View
      style={{
        flex: 1,
        width: layout.width,
        alignSelf: 'center',
        paddingTop: m.safeTop,
        paddingBottom: layout.pad.bottom,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <TodayHeader bp="phone" c={c} offline={m.offline} date="" />
        {/* No ring while loading (O236): the week fades in when the answer has one; the title keeps its 56. */}
        {m.week === null || m.ring.at === 'hero' || m.failed ? null : (
          <TodayWeekIn reduced={m.reduced}>
            <TodayWeek
              week={m.week}
              done={m.shownDone}
              bump={m.bump}
              ready={m.counting}
              tiny={layout.tiny}
              narrow={layout.narrow}
              look={m.look}
              c={c}
              flight={m.flight}
            />
          </TodayWeekIn>
        )}
      </View>
      {m.failed ? null : (
        <>
          <TodayFilters
            value={m.deck?.filter ?? 'all'}
            counts={m.counts}
            bp="phone"
            loading={m.loading}
            onChange={m.filter}
          />
          <View
            style={{ opacity: emptyFilter ? 0 : 1 }}
            pointerEvents={emptyFilter ? 'none' : 'auto'}
            accessibilityElementsHidden={emptyFilter}
            importantForAccessibility={emptyFilter ? 'no-hide-descendants' : 'auto'}
          >
            <TodayTokens
              clients={m.deck === null ? null : m.visible}
              done={m.deck?.done ?? new Set()}
              current={m.top?.id ?? null}
              pop={m.pop}
              waiting={m.waiting}
              look={m.look}
              mode={m.theme}
              reduced={m.reduced}
              entrance={m.entrance}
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
          reduced={m.reduced}
          act={m.drag.act}
          skip={m.drag.skip}
          onSkip={() => m.skip()}
          onGo={m.act}
        />
      )}
    </View>
  );
};
