import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { GD_CHECK_D, GD_FORM, GdRollNative } from '@gymos/ui';
import type { GdGoBodyProps } from '../../gd-go-types';
import { useGdGo } from './use-gd-go';
import { useGdGoMotion } from './use-gd-go-motion.native';

const { go } = GD_FORM;

const AnimatedPath = Animated.createAnimatedComponent(Path);

/**
 * Native: the inside of the primary after a submit (9.14): the label rolls to the waiting words, slides 14 px
 * to the middle and fades out on success; a translated gradient band crosses on a loop, clipped by the
 * button; the check's `strokeDashoffset` draws after 140 ms. Web: `gd-go-body.tsx`.
 */
export const GdGoBody = ({ label, form, textStyle, color, arrow }: GdGoBodyProps) => {
  const g = useGdGo(label, form, arrow !== null);
  const m = useGdGoMotion(g.state, g.reduced);
  if (textStyle.lineHeight === undefined)
    throw new Error('GdGoBody: the label needs a line height');
  return (
    <>
      <Animated.View style={m.labelStyle}>
        <GdRollNative
          value={g.words}
          style={{ ...textStyle, color }}
          lineHeight={textStyle.lineHeight}
        />
      </Animated.View>
      {arrow === null ? null : <Animated.View style={m.arrowStyle}>{arrow}</Animated.View>}
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}
      >
        <Svg
          width={go.check.size}
          height={go.check.size}
          viewBox="0 0 24 24"
          fill="none"
          stroke={color}
          strokeWidth={go.check.stroke}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <AnimatedPath
            d={GD_CHECK_D}
            strokeDasharray={[go.check.dash, go.check.dash]}
            animatedProps={m.checkProps}
          />
        </Svg>
      </View>
      {g.state.band ? (
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: 'absolute',
              top: 0,
              bottom: 0,
              start: 0,
              width: `${go.band.widthPercent}%`,
              backgroundImage: `linear-gradient(${go.band.angle}deg, ${g.sweep.ls0}, ${g.sweep.ls} ${go.band.midStopPercent}%, ${g.sweep.ls0})`,
            },
            m.bandStyle,
          ]}
        />
      ) : null}
    </>
  );
};
