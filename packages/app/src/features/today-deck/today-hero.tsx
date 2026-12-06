'use client';

import type { RefObject } from 'react';
import { Text, View } from 'react-native';
import { GdWeekRing, type GdBreakpoint, type GlassDeckColors, type GlassLook } from '@gymos/ui';
import { GdButton } from '../../glass-deck/gd-button';
import { GdEmptyNote } from '../../glass-deck/gd-empty-note';
import { gdText } from '../../glass-deck/gd-text';
import { HERO_LINE, nextCheckIn } from './today-deck-copy';
import { shortDate, type DeckWeek } from './today-deck-data';
import type { ViewHandle } from './today-view-handle';

export type TodayHeroProps = {
  week: DeckWeek | null;
  done: number;
  bump: number;
  nextDueOn: string | null;
  bp: GdBreakpoint;
  viewportHeight: number;
  look: GlassLook;
  c: GlassDeckColors;
  ringRef: RefObject<ViewHandle | null>;
  openClients: () => void;
};

/**
 * The cleared day (design.md 3.8): the week ring large on the stage, "Today is clear.", the next check-in,
 * and "Open Clients". With no week to show, the shared empty note says the same (O200).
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
  ringRef,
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
  return (
    <View role="status" style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <View ref={ringRef}>
        <GdWeekRing
          done={done}
          total={week.total}
          size={bp === 'phone' ? 'heroPhone' : 'heroDesktop'}
          viewportHeight={viewportHeight}
          bump={bump}
          look={look}
        />
      </View>
      <Text
        style={[gdText('heroLine', bp), { color: c.inkSky, marginTop: 24, textAlign: 'center' }]}
      >
        {HERO_LINE}
      </Text>
      {next === null ? null : (
        <Text style={[gdText('heroLineSecond', bp), { color: c.inkSky, textAlign: 'center' }]}>
          {next}
        </Text>
      )}
      <View style={{ marginTop: 24 }}>
        <GdButton kind="quiet" label="Open Clients" onPress={openClients} />
      </View>
    </View>
  );
};
