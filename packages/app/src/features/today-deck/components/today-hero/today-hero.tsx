'use client';

import type { RefObject } from 'react';
import { Text, View } from 'react-native';
import {
  gdRingDiameter,
  GdWeekRing,
  type GdBreakpoint,
  type GlassDeckColors,
  type GlassLook,
} from '@gymos/ui';
import { GdButton } from '../../../../glass-deck/gd-button/gd-button';
import { GdEmptyNote } from '../../../../glass-deck/gd-empty-note/gd-empty-note';
import { gdText } from '../../../../glass-deck/gd-text';
import { countText, HERO_LINE, nextCheckIn } from '../../today-deck-copy';
import { shortDate, type DeckWeek } from '../../today-deck-data';
import { tr, webStyle } from '../../today-motion-style';
import type { ViewHandle } from '../../today-view-handle';

export type TodayHeroProps = {
  week: DeckWeek | null;
  done: number;
  bump: number;
  nextDueOn: string | null;
  bp: GdBreakpoint;
  viewportHeight: number;
  look: GlassLook;
  c: GlassDeckColors;
  /** The ring has landed: the line and the button rise in (4.3, 5.8 step 3). */
  landed: boolean;
  /** The round veil is on (`useHeroVeil`). */
  veil: boolean;
  reduced: boolean;
  ringRef: RefObject<ViewHandle | null>;
  /** The band inside the ring, hidden for the first 70% of the flight (5.8). */
  ringTextRef: RefObject<ViewHandle | null>;
  openClients: () => void;
};

/** The band under the figure fills the ring's lower .36 of its diameter (today.html `.hero .wk-t`). */
const BAND = 0.36;

/**
 * The cleared day (design.md 3.8): the week ring large on the stage with "of N this week" inside it, "Today
 * is clear.", the next check-in and "Open Clients", over a round veil that keeps the line readable on open
 * sky. With no week to show, the shared empty note says the same (O200).
 */
export const TodayHero = ({
  week,
  done,
  bump,
  nextDueOn,
  bp,
  viewportHeight,
  look,
  c,
  landed,
  veil,
  reduced,
  ringRef,
  ringTextRef,
  openClients,
}: TodayHeroProps) => {
  const next = nextDueOn === null ? null : nextCheckIn(shortDate(nextDueOn));
  if (week === null)
    return (
      <GdEmptyNote
        icon="check"
        title={HERO_LINE}
        line={next ?? ''}
        action={{ label: 'Open Clients', onPress: openClients }}
      />
    );
  const size = bp === 'phone' ? 'heroPhone' : 'heroDesktop';
  const d = gdRingDiameter(size, viewportHeight);
  return (
    <View role="status" style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <View
        aria-hidden
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          start: 0,
          end: 0,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View
          style={[
            webStyle({
              width: 'min(560px, 150%)',
              aspectRatio: 1,
              flexShrink: 0,
              borderRadius: '50%',
              backgroundImage: `radial-gradient(closest-side, ${c.vig} 35%, transparent)`,
            }),
            { opacity: veil ? 1 : 0 },
            tr('veil', reduced),
          ]}
        />
      </View>
      <View ref={ringRef}>
        <GdWeekRing
          done={done}
          total={week.total}
          size={size}
          viewportHeight={viewportHeight}
          bump={bump}
          look={look}
        />
      </View>
      <View
        ref={ringTextRef}
        style={{ marginTop: -d * BAND, height: d * BAND, zIndex: 1, alignItems: 'center' }}
      >
        <Text style={[gdText('caption', bp), { color: c.ink2, textAlign: 'center' }]}>
          {'of '}
          <Text style={{ fontWeight: '650' as never, color: c.ink }}>{countText(week.total)}</Text>
          {' this week'}
        </Text>
      </View>
      <View
        style={[
          {
            alignItems: 'center',
            opacity: landed ? 1 : 0,
            transform: [{ translateY: landed ? 0 : 8 }],
          },
          tr('rise', reduced),
        ]}
      >
        <Text
          style={[
            gdText('heroLine', bp),
            { color: c.inkSky, marginTop: 24, paddingHorizontal: 16, textAlign: 'center' },
          ]}
        >
          {HERO_LINE}
        </Text>
        {next === null ? null : (
          <Text style={[gdText('heroLineSecond', bp), { color: c.inkSky, textAlign: 'center' }]}>
            {next}
          </Text>
        )}
        <View style={{ marginTop: 24 }}>
          <GdButton kind="hero" label="Open Clients" onPress={openClients} />
        </View>
      </View>
    </View>
  );
};
