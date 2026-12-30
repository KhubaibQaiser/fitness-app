import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { GD_ICON_USES, type GlassDeckColors } from '@gymos/ui';
import { useDoneStamp } from '../../use-done-stamp.native';
import { TodayBand } from '../today-band.native';

const CHECK = 'M5 12.500l4.500 4.500L19 7.500';
const AnimatedPath = Animated.createAnimatedComponent(Path);

/**
 * Native done stamp and sweep (design.md 5.7): a 96 px `lens` disc stamps the card's centre while a 48 px
 * check draws itself, and a band of light 55% wide sweeps the glass. Web: `today-done-stamp.tsx`.
 */
export const TodayDoneStamp = ({
  on,
  c,
  shadowNear,
  reduced,
  width,
}: {
  on: boolean;
  c: GlassDeckColors;
  shadowNear: string;
  reduced: boolean;
  /** The card's width, for the sweep's travel. */
  width: number;
}) => {
  const use = GD_ICON_USES.doneStamp;
  const a = useDoneStamp(on, reduced, width);
  return (
    <View pointerEvents="none" accessibilityElementsHidden style={FILL}>
      <Animated.View
        style={[{ position: 'absolute', top: 0, bottom: 0, start: 0, width: '55%' }, a.sweep]}
      >
        <TodayBand id="gd-done-sweep" color={c.edgeHi} mid={0.48} />
      </Animated.View>
      <Animated.View style={[DISC, { backgroundColor: c.lens, boxShadow: shadowNear }, a.disc]}>
        <Svg
          width={use.size}
          height={use.size}
          viewBox="0 0 24 24"
          fill="none"
          stroke={c.onLens}
          strokeWidth={use.stroke}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <AnimatedPath d={CHECK} strokeDasharray={30} animatedProps={a.check} />
        </Svg>
      </Animated.View>
    </View>
  );
};

const FILL = { position: 'absolute', top: 0, bottom: 0, start: 0, end: 0 } as const;
const DISC = {
  position: 'absolute',
  top: '50%',
  start: '50%',
  width: 96,
  height: 96,
  marginTop: -48,
  marginStart: -48,
  borderRadius: 48,
  alignItems: 'center',
  justifyContent: 'center',
} as const;
