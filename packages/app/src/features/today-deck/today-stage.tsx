'use client';

import { View } from 'react-native';
import { GLASS_DECK_COLORS } from '@gymos/ui';
import { GdEmptyNote } from '../../glass-deck/gd-empty-note';
import { TodayCardSkeleton } from './today-card-skeleton';
import { emptyFilterNote, ERROR_COPY, KIND_COPY } from './today-deck-copy';
import { TodayHero } from './today-hero';
import { TodayStack } from './today-stack';
import { TodayStageLight } from './today-stage-light';
import { useTodayHandoff } from './use-today-handoff';
import type { TodayScreenModel } from './use-today-screen';

/**
 * The stage (design.md 3.4 to 3.8, 4.1 to 4.7): the light, then one of the deck, its waiting shape, the
 * empty-filter note, the cleared day's hero or the error note. The deck box is placed by the layout.
 */
export const TodayStage = ({ m }: { m: TodayScreenModel }) => {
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
  const deckBox = layout.phone
    ? { position: 'absolute', top: layout.top, start: 16, end: 16, bottom: 8 }
    : {
        position: 'absolute',
        top: layout.top,
        height: layout.ch,
        // The stage is the card's own column from 1024: the card starts at its left edge (2.5).
        width: layout.cardWidth,
        start: 0,
      };
  const openClients = () => m.navigate('/clients');
  const filter = m.deck?.filter ?? 'all';
  // The hand-off from sign-in (auth design.md 7.9): the arriving panel is the top card until it lands.
  const handoff = useTodayHandoff({
    top: m.top,
    none: m.failed || hero || m.mode === 'emptyFilter',
    layout,
    reduced,
    clients: m.queue.length,
    announce: m.announce,
  });
  return (
    <View ref={handoff.stage} style={{ flex: 1, position: 'relative', minHeight: 0 }}>
      <TodayStageLight
        ref={m.refs.light}
        kind={lightKind}
        phone={layout.phone}
        mode={m.theme}
        reduced={reduced}
      />
      {m.failed ? (
        <GdEmptyNote
          icon="alert"
          title={ERROR_COPY.title}
          line={m.networkFailure ? ERROR_COPY.network : ERROR_COPY.server}
          action={{ label: ERROR_COPY.action, onPress: m.retry }}
        />
      ) : m.mode === 'emptyFilter' && filter !== 'all' ? (
        // Centred in the deck's box, not the whole stage (today.html: `.empty` lives in `.deck`).
        <View style={deckBox as never}>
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
          bp={layout.bp}
          viewportHeight={layout.height}
          look={m.look}
          c={c}
          landed={m.heroIn}
          veil={m.heroVeil}
          reduced={reduced}
          ringRef={m.refs.ringEl}
          ringTextRef={m.refs.ringText}
          openClients={openClients}
        />
      ) : (
        <View ref={handoff.slot} testID="today-block-deck" style={deckBox as never}>
          {m.skeleton && !handoff.hidesSlot ? (
            <TodayCardSkeleton
              pad={layout.cardPad}
              fading={m.skeletonFading}
              reduced={reduced}
              backs={layout.turns}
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
                band: layout.band,
                nudged: m.nudged,
                reduced,
                busy: m.busy,
                ring: m.dom.ringEl,
                light: m.dom.light,
                skipButton: m.dom.skipButton,
                goButton: m.dom.goButton,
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
