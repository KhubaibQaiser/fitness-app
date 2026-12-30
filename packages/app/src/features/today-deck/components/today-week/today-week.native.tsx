import { Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { gdFontFace, GdRoll, GdWeekRing, type GlassDeckColors, type GlassLook } from '@gymos/ui';
import { gdText } from '../../../../glass-deck/gd-text';
import { countText } from '../../today-deck-copy';
import type { DeckWeek } from '../../today-deck-data';
import type { useRingFlight } from '../../use-ring-flight.native';

export type TodayWeekProps = {
  /** The phone draws no week while loading (O236). */
  week: DeckWeek;
  done: number;
  bump: number;
  ready: boolean;
  /** Under 375 px "this week" is dropped (2.1). */
  tiny: boolean;
  /** Under 400 px the group tightens: gap 6, 4 px in on the left. */
  narrow: boolean;
  look: GlassLook;
  c: GlassDeckColors;
  /** The ring's flight between the header and the stage (5.8). */
  flight: ReturnType<typeof useRingFlight>;
};

const LINE = gdText('weekText', 'phone');
// The phone has no weekTotal role: the total is the line's own size at 650 (prototype `.roll`), drawn at
// the O217 substitute cut.
const TOTAL = { ...LINE, fontFamily: gdFontFace('ui', 650).fontFamily };

/**
 * Native week in the phone header (design.md 3.2): the 44 px ring, then "of N" over "this week", the
 * total rolling. Web: `today-week.tsx`.
 */
export const TodayWeek = ({
  week,
  done,
  bump,
  ready,
  tiny,
  narrow,
  look,
  c,
  flight,
}: TodayWeekProps) => {
  const { total } = week;
  const lineHeight = LINE.lineHeight ?? 16;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        minHeight: 56,
        gap: narrow ? 6 : 8,
        paddingStart: narrow ? 4 : 8,
        paddingEnd: 16,
      }}
    >
      <Animated.View style={flight.ringStyle}>
        <View ref={flight.ref} onLayout={flight.onLayout}>
          <GdWeekRing
            done={done}
            total={total}
            size="small"
            bump={bump}
            ready={ready}
            look={look}
          />
        </View>
      </Animated.View>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Animated.View style={flight.textStyle}>
          <View style={{ flexDirection: 'row' }}>
            <Text style={[LINE, { color: c.inkSky }]}>{'of '}</Text>
            <GdRoll
              value={countText(total)}
              ready={ready}
              lineHeight={lineHeight}
              style={{ ...TOTAL, color: c.inkSky }}
            />
          </View>
          {tiny ? null : <Text style={[LINE, { color: c.inkSky }]}>this week</Text>}
        </Animated.View>
      </View>
    </View>
  );
};
