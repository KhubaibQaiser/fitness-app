'use client';

import type { RefObject } from 'react';
import { Text, View } from 'react-native';
import {
  GdRoll,
  GdWeekRing,
  type GdBreakpoint,
  type GlassDeckColors,
  type GlassLook,
} from '@gymos/ui';
import { gdText } from '../../glass-deck/gd-text';
import { countText } from './today-deck-copy';
import type { DeckWeek } from './today-deck-data';
import type { ViewHandle } from './today-view-handle';

export type TodayWeekProps = {
  week: DeckWeek;
  done: number;
  bump: number;
  ready: boolean;
  bp: GdBreakpoint;
  /** Under 375 px the phone drops "this week" (2.1). */
  tiny: boolean;
  look: GlassLook;
  c: GlassDeckColors;
  /** The ring's box, for its flight to the stage (5.8). */
  ringRef: RefObject<ViewHandle | null>;
};

const SIZE = { phone: 'small', compact: 'medium', desktop: 'large' } as const;

/**
 * The week in the header (design.md 3.2): the ring with this week's done count, and "of N this week"
 * beside it. Hidden by the screen when there is no week to show (O200).
 */
export const TodayWeek = ({
  week,
  done,
  bump,
  ready,
  bp,
  tiny,
  look,
  c,
  ringRef,
}: TodayWeekProps) => {
  const phone = bp === 'phone';
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: phone ? 8 : bp === 'compact' ? 16 : 24,
        paddingStart: phone ? 8 : 0,
        paddingEnd: phone ? 16 : 0,
      }}
    >
      <View ref={ringRef}>
        <GdWeekRing
          done={done}
          total={week.total}
          size={SIZE[bp]}
          bump={bump}
          ready={ready}
          look={look}
        />
      </View>
      <Text aria-hidden style={[gdText('weekText', bp), { color: c.inkSky }]}>
        {'of '}
        {/* The phone has no weekTotal size: the total is the line's own size at 650 (prototype `.roll`). */}
        <Text style={phone ? { fontWeight: '650' as never } : gdText('weekTotal', bp)}>
          <GdRoll value={countText(week.total)} ready={ready} />
        </Text>
        {phone ? (tiny ? '' : '\nthis week') : '\ncheck-ins done this week'}
      </Text>
    </View>
  );
};
