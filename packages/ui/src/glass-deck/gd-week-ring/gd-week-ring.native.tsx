import { View, type TextStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { GLASS_DECK_COLORS } from '../colors';
import { GdFarPlate } from '../gd-far-plate/gd-far-plate';
import { GdRingBloom } from '../gd-ring-bloom';
import {
  GD_HERO_FIGURE_RAISE,
  GD_RING_BOX,
  GD_RING_RADIUS,
  GD_RING_SIZES,
  gdArcInBoxUnits,
  gdRingDiameter,
  gdRingFigure,
  gdRingFigureText,
  gdRingLabel,
} from '../gd-ring-maths';
import { GdRoll } from '../gd-roll/gd-roll.native';
import { gdTextProps } from '../gd-text-props';
import { KIND_LIGHT_PCM } from '../kind-lights';
import { GD_RADIUS_ROUND } from '../radii';
import { gdTextStyle } from '../text-style';
import { useGlassDeckMode } from '../use-glass-deck-mode';
import { isHeroSize, type GdWeekRingProps } from './gd-week-ring-props';
import { useGdRingMotion } from './use-gd-ring-motion.native';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Native week ring (shared design.md 9.5). Web: `gd-week-ring.tsx`. */
export const GdWeekRing = ({
  done,
  total,
  size,
  viewportHeight = 0,
  bump = 0,
  ready = true,
  empty = false,
  look,
}: GdWeekRingProps) => {
  const mode = useGlassDeckMode();
  const c = GLASS_DECK_COLORS[mode];
  const hero = isHeroSize(size);
  const d = gdRingDiameter(size, viewportHeight);
  const text = gdRingFigureText(done);
  const fig = gdRingFigure(size, text, d);
  const arc = gdArcInBoxUnits(done, total);
  const stroke = GD_RING_SIZES[size].stroke;
  const m = useGdRingMotion(arc.offset, stroke, bump, hero);
  const style = {
    ...gdTextStyle('ringFigure', 'phone'),
    fontSize: fig.fontSize,
    lineHeight: fig.fontSize,
    letterSpacing: fig.tracking * fig.fontSize,
  };
  const textProps = gdTextProps(style, c.ink);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={gdRingLabel(done, total)}>
      <Animated.View style={[{ width: d, height: d }, m.ringStyle]}>
        <Animated.View
          pointerEvents="none"
          style={[{ position: 'absolute', top: 0, start: 0 }, m.bloomStyle]}
        >
          <GdRingBloom diameter={d} color={KIND_LIGHT_PCM[mode].clear} />
        </Animated.View>
        <GdFarPlate look={look} radius={GD_RADIUS_ROUND} style={{ width: d, height: d }} />
        <Svg
          width={d}
          height={d}
          viewBox={`0 0 ${GD_RING_BOX} ${GD_RING_BOX}`}
          style={{ position: 'absolute', top: 0, start: 0 }}
        >
          <Circle
            cx={GD_RING_BOX / 2}
            cy={GD_RING_BOX / 2}
            r={GD_RING_RADIUS}
            fill="none"
            stroke={c.arc}
            strokeWidth={stroke}
          />
          <AnimatedCircle
            cx={GD_RING_BOX / 2}
            cy={GD_RING_BOX / 2}
            r={GD_RING_RADIUS}
            fill="none"
            stroke={c.lens}
            opacity={empty ? 0 : 1}
            strokeLinecap="round"
            strokeDasharray={`${arc.dash}`}
            transform={`rotate(-90 ${GD_RING_BOX / 2} ${GD_RING_BOX / 2})`}
            animatedProps={m.arcProps}
          />
        </Svg>
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 0,
            start: 0,
            width: d,
            height: d,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: empty ? 0 : 1,
            transform: hero ? [{ translateY: -d * GD_HERO_FIGURE_RAISE }] : undefined,
          }}
        >
          <GdRoll
            value={text}
            ready={ready}
            lineHeight={fig.fontSize}
            style={textProps.style as TextStyle}
          />
        </View>
      </Animated.View>
    </View>
  );
};
