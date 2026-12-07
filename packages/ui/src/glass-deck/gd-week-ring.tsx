'use client';

import { Text } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { View } from 'tamagui';
import { useReducedMotion } from '../motion/use-reduced-motion';
import { GLASS_DECK_COLORS } from './colors';
import { GdFarPlate } from './gd-far-plate';
import { GD_PARTS_STYLE_HREF, gdPartsWebCss } from './gd-parts-web-css';
import { GdRingBloom } from './gd-ring-bloom';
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
} from './gd-ring-maths';
import { GdRoll } from './gd-roll';
import { gdTextProps } from './gd-text-props';
import { isHeroSize, type GdWeekRingProps } from './gd-week-ring-props';
import { KIND_LIGHT_PCM } from './kind-lights';
import { GD_RADIUS_ROUND } from './radii';
import { gdTextStyle } from './text-style';
import { useGdRingBump } from './use-gd-ring-bump';
import { useGlassDeckMode } from './use-glass-deck-mode';

/**
 * Web week ring (shared design.md 9.5): a far-glass disc, an SVG track and arc, the rolling figure. The arc
 * and its width move by CSS transition (`gd-ring-arc`); the bump and the bloom are Web Animations with the
 * curve on each segment (10.10). Reduced motion cuts all three. The native file is `gd-week-ring.native.tsx`.
 */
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
  const reduced = useReducedMotion();
  const hero = isHeroSize(size);
  const d = gdRingDiameter(size, viewportHeight);
  const text = gdRingFigureText(done);
  const fig = gdRingFigure(size, text, d);
  const arc = gdArcInBoxUnits(done, total);
  const { ring, bloom } = useGdRingBump(bump, hero, reduced);
  return (
    <View
      role="img"
      aria-label={gdRingLabel(done, total)}
      style={{ width: d, height: d, zIndex: 0 }}
    >
      <style href={GD_PARTS_STYLE_HREF} precedence="default">
        {gdPartsWebCss()}
      </style>
      <View ref={ring as never} style={{ width: d, height: d }}>
        <View
          ref={bloom as never}
          pointerEvents="none"
          style={{ position: 'absolute', top: 0, start: 0, opacity: 0, zIndex: -1 }}
        >
          <GdRingBloom diameter={d} color={KIND_LIGHT_PCM[mode].clear} />
        </View>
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
            strokeWidth={GD_RING_SIZES[size].stroke}
          />
          <Circle
            cx={GD_RING_BOX / 2}
            cy={GD_RING_BOX / 2}
            r={GD_RING_RADIUS}
            fill="none"
            stroke={c.lens}
            strokeWidth={GD_RING_SIZES[size].stroke}
            opacity={empty ? 0 : 1}
            strokeLinecap="round"
            strokeDasharray={`${arc.dash}`}
            strokeDashoffset={arc.offset}
            transform={`rotate(-90 ${GD_RING_BOX / 2} ${GD_RING_BOX / 2})`}
            // The web Svg shim passes this to the DOM; react-native-svg's types don't list it.
            {...({ className: `gd-ring-arc${reduced ? ' gd-rm' : ''}` } as object)}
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
          <Text
            {...gdTextProps(
              {
                ...gdTextStyle('ringFigure', 'phone'),
                fontSize: fig.fontSize,
                lineHeight: fig.fontSize,
                letterSpacing: fig.tracking * fig.fontSize,
              },
              c.ink,
            )}
          >
            <GdRoll value={text} ready={ready} />
          </Text>
        </View>
      </View>
    </View>
  );
};
