import { View } from 'react-native';
import { GLASS_DECK_COLORS } from '@gymos/ui';
import { GdEmptyNote } from '../../../../glass-deck/gd-empty-note/gd-empty-note';
import { emptyFilterNote, ERROR_COPY, KIND_COPY } from '../../today-deck-copy';
import { deckInset } from '../../today-deck-layout';
import type { TodayNativeModel } from '../../use-today-screen.native';
import { TodayCardSkeleton } from '../today-card/components/today-card-skeleton.native';
import { TodayHero } from '../today-hero/today-hero.native';
import { TodayStack } from '../today-stack/today-stack.native';
import { TodayStageLight } from '../today-stage-light/today-stage-light.native';

/**
 * Native stage (design.md 3.5, 4.1 to 4.7): the light, then one of the deck, its waiting shape, the
 * empty-filter note, the cleared day's hero or the error note. The deck box sits `peek × 2 + 8` down,
 * 16 in on each side and 8 above the actions. Web: `today-stage.tsx`.
 */
export const TodayStage = ({ m }: { m: TodayNativeModel }) => {
  const { layout, reduced } = m;
  const c = GLASS_DECK_COLORS[m.theme];
  const hero = m.mode === 'cleared' && m.ring.at === 'hero';
  const lightKind = m.failed
    ? null
    : m.top !== null
      ? KIND_COPY[m.top.kind].light
      : hero
        ? 'clear'
        : null;
  const deckBox = {
    position: 'absolute',
    top: deckInset(2),
    start: 16,
    end: 16,
    bottom: 8,
  } as const;
  const openClients = () => m.navigate('/clients');
  const filter = m.deck?.filter ?? 'all';
  return (
    <View style={{ flex: 1, minHeight: 0 }}>
      <TodayStageLight
        kind={lightKind}
        mode={m.theme}
        reduced={reduced}
        x={m.drag.lightX}
        y={m.drag.lightY}
      />
      {m.failed ? (
        <GdEmptyNote
          icon="alert"
          title={ERROR_COPY.title}
          line={m.networkFailure ? ERROR_COPY.network : ERROR_COPY.server}
          action={{ label: ERROR_COPY.action, onPress: m.retry }}
        />
      ) : m.mode === 'emptyFilter' && filter !== 'all' ? (
        <View style={deckBox}>
          <GdEmptyNote
            icon="check"
            {...emptyFilterNote(filter, m.counts.all)}
            action={{
              label: emptyFilterNote(filter, m.counts.all).action,
              onPress: () => m.filter('all'),
            }}
          />
        </View>
      ) : hero ? (
        <TodayHero
          week={m.week}
          done={m.shownDone}
          bump={m.bump}
          nextDueOn={m.nextDueOn}
          viewportHeight={layout.height}
          width={layout.width}
          look={m.look}
          c={c}
          landed={m.heroIn}
          veil={m.heroVeil}
          reduced={reduced}
          flight={m.flight}
          openClients={openClients}
        />
      ) : (
        <View style={deckBox}>
          {m.skeleton ? (
            <TodayCardSkeleton
              bp={layout.bp}
              pad={layout.cardPad}
              fading={m.skeletonFading}
              reduced={reduced}
              backs={2}
            />
          ) : null}
          {m.deck === null ? null : (
            <TodayStack
              layout={layout}
              env={{
                queue: m.queue,
                move: m.move,
                moment: m.moment,
                entrance: m.entrance,
                reduced,
                busy: m.busy,
                ring: m.flight.ref,
                drag: m.drag,
                act: m.act,
                skip: m.skip,
                jump: m.jump,
                say: m.announce,
              }}
            />
          )}
        </View>
      )}
    </View>
  );
};
