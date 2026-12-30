'use client';

import type { RefObject } from 'react';
import { Text, View } from 'react-native';
import { GdRoll, GdWeekRing, type GlassDeckColors, type GlassLook } from '@gymos/ui';
import { gdText } from '../../../../glass-deck/gd-text';
import { countText } from '../../today-deck-copy';
import type { DeckWeek } from '../../today-deck-data';
import type { DeckLayout } from '../../today-deck-layout';
import type { ViewHandle } from '../../today-view-handle';

export type TodayWeekProps = {
  /** Null while loading: the ring's disc only; the arc, figure and text keep their place, hidden (4.1). */
  week: DeckWeek | null;
  done: number;
  bump: number;
  ready: boolean;
  /**
   * The group's form (3.2, 2.5): the phone's; `header`, the phone's one step up beside the desktop title
   * (52 px ring, 1024 to 1167); `compact` (88) and `desktop` (120) at the head of the detail column.
   */
  form: DeckLayout['week'];
  /** Under 375 px the phone drops "this week" (2.1). */
  tiny: boolean;
  /** Under 400 px the phone group tightens: gap 6, 4 px in on the left (today.html max-width 399px). */
  narrow: boolean;
  look: GlassLook;
  c: GlassDeckColors;
  /** The ring's box, for its flight to the stage (5.8). */
  ringRef: RefObject<ViewHandle | null>;
  /** The text beside the ring, hidden for the first 70% of the flight back from the stage (5.8). */
  textRef: RefObject<ViewHandle | null>;
};

const SIZE = { phone: 'small', header: 'header', compact: 'medium', desktop: 'large' } as const;

/**
 * The week in the header (design.md 3.2): the ring with this week's done count, and "of N this week"
 * beside it. Hidden by the screen when there is no week to show (O200).
 */
export const TodayWeek = ({
  week,
  done,
  bump,
  ready,
  form,
  tiny,
  narrow,
  look,
  c,
  ringRef,
  textRef,
}: TodayWeekProps) => {
  const phone = form === 'phone';
  // The short words at the phone's sizes; from 1168 the long ones at the band's.
  const short = phone || form === 'header';
  const bp = short ? 'phone' : form;
  const total = week?.total ?? 0;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        // Phone: the title row's 56. Desktop: the ring's own height, the words centred on it (2.5).
        ...(phone ? { minHeight: 56 } : {}),
        gap: phone ? (narrow ? 6 : 8) : form === 'header' ? 8 : form === 'compact' ? 16 : 24,
        paddingStart: phone ? (narrow ? 4 : 8) : 0,
        paddingEnd: phone ? 16 : 0,
      }}
    >
      <View ref={ringRef}>
        <GdWeekRing
          done={week === null ? 0 : done}
          // A placeholder total while loading: the arc is not drawn (`empty`).
          total={week === null ? 1 : total}
          size={SIZE[form]}
          bump={bump}
          ready={ready}
          empty={week === null}
          look={look}
        />
      </View>
      <View ref={textRef}>
        <Text
          aria-hidden
          style={[gdText('weekText', bp), { color: c.inkSky, opacity: week === null ? 0 : 1 }]}
        >
          {'of '}
          {/* The phone has no weekTotal size: the total is the line's own size at 650 (prototype `.roll`). */}
          <Text style={short ? { fontWeight: '650' as never } : gdText('weekTotal', bp)}>
            <GdRoll value={countText(total)} ready={ready} />
          </Text>
          {short ? (tiny ? '' : '\nthis week') : '\ncheck-ins done this week'}
        </Text>
      </View>
    </View>
  );
};
