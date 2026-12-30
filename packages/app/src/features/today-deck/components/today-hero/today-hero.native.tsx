import { Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import {
  gdFontFace,
  gdRingDiameter,
  GdWeekRing,
  type GlassDeckColors,
  type GlassLook,
} from '@gymos/ui';
import { GdButton } from '../../../../glass-deck/gd-button/gd-button';
import { GdEmptyNote } from '../../../../glass-deck/gd-empty-note/gd-empty-note';
import { gdText } from '../../../../glass-deck/gd-text';
import { countText, HERO_LINE, nextCheckIn } from '../../today-deck-copy';
import { shortDate, type DeckWeek } from '../../today-deck-data';
import type { useRingFlight } from '../../use-ring-flight.native';
import { useTodayHero } from '../../use-today-hero.native';

export type TodayHeroProps = {
  week: DeckWeek | null;
  done: number;
  bump: number;
  nextDueOn: string | null;
  viewportHeight: number;
  /** The stage's width: the veil is `min(560px, 150%)` across. */
  width: number;
  look: GlassLook;
  c: GlassDeckColors;
  /** The ring has landed: the line and the button rise in (4.3, 5.8 step 3). */
  landed: boolean;
  /** The round veil is on (`useHeroVeil`). */
  veil: boolean;
  reduced: boolean;
  flight: ReturnType<typeof useRingFlight>;
  openClients: () => void;
};

/** The band under the figure fills the ring's lower .36 of its diameter (today.html `.hero .wk-t`). */
const BAND = 0.36;
const CAPTION = gdText('caption', 'phone');

/**
 * Native cleared day (design.md 4.3): the week ring large on the stage with "of N this week" inside it,
 * "Today is clear.", the next check-in and "Open Clients", over a round veil. With no week to show, the
 * shared empty note (O200). Web: `today-hero.tsx`.
 */
export const TodayHero = (p: TodayHeroProps) => {
  const { week, c, flight } = p;
  const motion = useTodayHero(p.veil, p.landed, p.reduced);
  const next = p.nextDueOn === null ? null : nextCheckIn(shortDate(p.nextDueOn));
  if (week === null)
    return (
      <GdEmptyNote
        icon="check"
        title={HERO_LINE}
        line={next ?? ''}
        action={{ label: 'Open Clients', onPress: p.openClients }}
      />
    );
  const d = gdRingDiameter('heroPhone', p.viewportHeight);
  const veil = Math.min(560, p.width * 1.5);
  return (
    <View
      accessibilityRole="summary"
      style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
    >
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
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
        <Animated.View style={[{ width: veil, height: veil }, motion.veil]}>
          <Svg width={veil} height={veil}>
            <Defs>
              <RadialGradient id="today-hero-veil" cx="50%" cy="50%" r="50%">
                <Stop offset="0.35" stopColor={c.vig} stopOpacity={1} />
                <Stop offset="1" stopColor={c.vig} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Rect width={veil} height={veil} fill="url(#today-hero-veil)" />
          </Svg>
        </Animated.View>
      </View>
      <Animated.View style={flight.ringStyle}>
        <View ref={flight.ref} onLayout={flight.onLayout}>
          <GdWeekRing
            done={p.done}
            total={week.total}
            size="heroPhone"
            viewportHeight={p.viewportHeight}
            bump={p.bump}
            look={p.look}
          />
        </View>
      </Animated.View>
      <Animated.View
        style={[
          { marginTop: -d * BAND, height: d * BAND, zIndex: 1, alignItems: 'center' },
          flight.textStyle,
        ]}
      >
        <Text style={[CAPTION, { color: c.ink2, textAlign: 'center' }]}>
          {'of '}
          <Text style={{ fontFamily: gdFontFace('ui', 650).fontFamily, color: c.ink }}>
            {countText(week.total)}
          </Text>
          {' this week'}
        </Text>
      </Animated.View>
      <Animated.View style={[{ alignItems: 'center' }, motion.rise]}>
        <Text
          style={[
            gdText('heroLine', 'phone'),
            { color: c.inkSky, marginTop: 24, paddingHorizontal: 16, textAlign: 'center' },
          ]}
        >
          {HERO_LINE}
        </Text>
        {next === null ? null : (
          <Text
            style={[gdText('heroLineSecond', 'phone'), { color: c.inkSky, textAlign: 'center' }]}
          >
            {next}
          </Text>
        )}
        <View style={{ marginTop: 24 }}>
          <GdButton kind="hero" label="Open Clients" onPress={p.openClients} />
        </View>
      </Animated.View>
    </View>
  );
};
