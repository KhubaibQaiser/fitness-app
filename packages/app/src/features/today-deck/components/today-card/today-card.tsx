'use client';

import type { RefObject } from 'react';
import { View } from 'react-native';
import { GlassDeckSurface } from '@gymos/platform';
import type { CardRegistry } from '../../today-card-registry';
import { KIND_COPY } from '../../today-deck-copy';
import type { DeckClient } from '../../today-deck-data';
import type { DeckLayout } from '../../today-deck-layout';
import { tr, webStyle } from '../../today-motion-style';
import type { ViewHandle } from '../../today-view-handle';
import { useTodayCard } from '../../use-today-card';
import { TodayDoneStamp } from '../today-done-stamp/today-done-stamp';
import { TodayDragStamp } from '../today-drag-stamp/today-drag-stamp';
import { TodayTurnButton } from '../today-turn-seat/components/today-turn-button';
import { TodayTurnRing } from '../today-turn-seat/components/today-turn-ring';
import { TodayTurnSeat } from '../today-turn-seat/today-turn-seat';
import { TodayCardBack } from './components/today-card-back';
import { TodayCardFront } from './components/today-card-front';

export type TodayCardProps = {
  /** The card's entry in the registry: its client id and skip count (`use-card-keys.ts`). */
  cardKey: string;
  client: DeckClient;
  depth: number;
  /** Leaving the stack by a fade (filter, back step). */
  gone: boolean;
  deal: boolean;
  layout: DeckLayout;
  /** The done moment's stamp is on the card. */
  stamped: boolean;
  /** Showing its back at rest (where the card turns: the phone, and desktop's two panes). */
  flipped: boolean;
  /** Turning: both sides draw on frozen glass; the live blur is off (5.6). */
  turning: boolean;
  registry: CardRegistry;
  turnRefs: { a: RefObject<ViewHandle | null>; b: RefObject<ViewHandle | null> } | null;
  onTurn: () => void;
  reduced: boolean;
};

const FILL = {
  position: 'absolute',
  top: 0,
  bottom: 0,
  start: 0,
  end: 0,
  borderRadius: 28,
} as const;

/**
 * One card of the stack (design.md 3.5 to 3.9, 5.5 to 5.7): the place in the stack, the face the drag
 * moves, the glass per depth, both sides, the stamps and the turn's shadow, rims and light.
 */
export const TodayCard = (p: TodayCardProps) => {
  const { client, depth, layout, reduced } = p;
  const front = depth === 0 && !p.gone;
  const card = useTodayCard(p.cardKey, p.registry, {
    depth,
    cardsBehind: layout.cardsBehind,
    gone: p.gone,
    deal: p.deal,
    reduced,
  });
  const { c } = card;
  const fade = tr('fade', reduced);
  const dim = { opacity: p.stamped ? 0.25 : 1 };
  const turn = (back: boolean) =>
    layout.turns ? (
      <TodayTurnSeat inset={back ? 12 : 0}>
        <TodayTurnRing />
        <TodayTurnButton
          ref={back ? p.turnRefs?.b : p.turnRefs?.a}
          name={client.name}
          back={back}
          c={c}
          field={c.field}
          disabled={!front}
          reduced={reduced}
          onPress={p.onTurn}
        />
      </TodayTurnSeat>
    ) : null;
  const side = { ...FILL, overflow: 'hidden', flexDirection: 'column' } as const;
  return (
    <View
      ref={card.refs.card}
      aria-hidden={!front}
      pointerEvents={depth > layout.cardsBehind || p.gone ? 'none' : 'auto'}
      style={[
        FILL,
        webStyle({
          cursor: front ? 'grab' : 'pointer',
          perspective: p.turning ? '1100px' : 'none',
        }),
      ]}
    >
      <View
        ref={card.refs.shadow}
        pointerEvents="none"
        style={[FILL, { display: 'none', boxShadow: card.shadowNear }]}
      >
        <View
          ref={card.refs.lift}
          style={[FILL, { opacity: 0, boxShadow: `0 44px 90px -24px ${c.liftSh}` }]}
        />
      </View>
      <View
        ref={card.refs.face}
        onLayout={card.onLayout}
        style={[
          // No clip on the face: it would cut the glass surfaces' drop shadow (the prototype's face
          // clips only its children, its own shadow paints outside). Each side clips its own content.
          FILL,
          webStyle({
            transformOrigin: p.turning ? '50% 50%' : '50% 80%',
            touchAction: layout.minHeight > layout.height ? 'pan-y' : 'none',
            transformStyle: p.turning ? 'preserve-3d' : 'flat',
          }),
          tr('card', reduced),
        ]}
      >
        <GlassDeckSurface
          depth="mid"
          radius={28}
          style={{ ...FILL, opacity: depth === 0 && !p.turning ? 1 : 0, ...fade }}
        />
        <GlassDeckSurface
          depth="far"
          radius={28}
          style={{ ...FILL, opacity: depth === 1 ? 1 : 0, ...fade }}
        />
        <GlassDeckSurface
          depth="far"
          tint="gd2"
          radius={28}
          style={{ ...FILL, opacity: depth >= 2 ? 1 : 0, ...fade }}
        />
        <View
          ref={card.refs.sideA}
          aria-hidden={p.flipped}
          // The hidden side stays laid over the shown one; it must not take the shown side's presses.
          pointerEvents={p.flipped ? 'none' : 'auto'}
          style={[
            side,
            {
              paddingHorizontal: layout.cardPad,
              paddingBottom: layout.cardPad,
              opacity: p.flipped && !p.turning ? 0 : 1,
            },
            p.turning
              ? webStyle({ transform: 'translateZ(2px)', backfaceVisibility: 'hidden' })
              : null,
          ]}
        >
          {p.turning ? <GlassDeckSurface depth="mid" tint="g2f" radius={28} style={FILL} /> : null}
          <View style={[{ flex: 1, minHeight: 0 }, dim, tr('fade', reduced)]}>
            <TodayCardFront
              client={client}
              bp={layout.bp}
              c={c}
              front={front}
              short={card.short}
              drawn={front}
              reduced={reduced}
            />
            {turn(false)}
          </View>
          <View
            ref={card.refs.glintA}
            pointerEvents="none"
            style={[
              GLINT,
              webStyle({
                backgroundImage: `linear-gradient(100deg, transparent, ${c.edgeHi} 50%, transparent)`,
              }),
            ]}
          />
        </View>
        <View
          ref={card.refs.sideB}
          aria-hidden={!p.flipped}
          pointerEvents={p.flipped ? 'auto' : 'none'}
          style={[
            side,
            {
              display: layout.turns ? 'flex' : 'none',
              paddingHorizontal: 12,
              paddingBottom: 12,
              opacity: p.flipped || p.turning ? 1 : 0,
            },
            p.turning
              ? webStyle({
                  transform: 'rotateY(180deg) translateZ(2px)',
                  backfaceVisibility: 'hidden',
                })
              : null,
          ]}
        >
          {p.turning ? <GlassDeckSurface depth="mid" tint="g2f" radius={28} style={FILL} /> : null}
          {layout.turns && (p.flipped || p.turning) ? (
            <View style={[{ flex: 1, minHeight: 0 }, dim, tr('fade', reduced)]}>
              <TodayCardBack client={client} c={c} short={card.short} />
              {turn(true)}
            </View>
          ) : null}
          <View
            ref={card.refs.glintB}
            pointerEvents="none"
            style={[
              GLINT,
              webStyle({
                backgroundImage: `linear-gradient(100deg, transparent, ${c.edgeHi} 50%, transparent)`,
              }),
            ]}
          />
        </View>
        {p.turning ? (
          <>
            <View
              pointerEvents="none"
              style={[
                RIM,
                { start: -2 },
                webStyle({
                  backgroundImage: `linear-gradient(transparent, ${c.edgeHi} 10%, ${c.edgeHi} 90%, transparent)`,
                }),
              ]}
            />
            <View
              pointerEvents="none"
              style={[
                RIM,
                { end: -2 },
                webStyle({
                  backgroundImage: `linear-gradient(transparent, ${c.edgeHi} 10%, ${c.edgeHi} 90%, transparent)`,
                }),
              ]}
            />
          </>
        ) : null}
        {/* The sweep travels from -110% to 290% and must stay inside the card's rounded edge. */}
        <View pointerEvents="none" style={[FILL, { overflow: 'hidden' }]}>
          <TodayDoneStamp on={p.stamped} c={c} shadowNear={card.shadowNear} reduced={reduced} />
        </View>
        <TodayDragStamp
          ref={card.refs.act}
          label={KIND_COPY[client.kind].action}
          icon="rightArrow"
          iconAfter
          fill={c.lens}
          ink={c.onLens}
          ring={c.edge}
          shadow={card.shadow}
          bp={layout.bp}
          place={{ start: layout.phone ? 16 : 24, top: 56, transform: [{ rotate: '-7deg' }] }}
        />
        <TodayDragStamp
          ref={card.refs.skip}
          label="Skip"
          icon="up"
          iconAfter={false}
          fill={c.g3}
          ink={c.ink}
          ring={c.edge}
          shadow={card.shadow}
          bp={layout.bp}
          place={{ start: '50%', bottom: 24, transform: [{ translateX: '-50%' }] }}
        />
      </View>
    </View>
  );
};

const GLINT = {
  position: 'absolute',
  top: 0,
  bottom: 0,
  start: 0,
  width: '60%',
  opacity: 0,
} as const;
const RIM = {
  position: 'absolute',
  top: 26,
  bottom: 26,
  width: 4,
  transform: [{ rotateY: '90deg' }],
} as const;
