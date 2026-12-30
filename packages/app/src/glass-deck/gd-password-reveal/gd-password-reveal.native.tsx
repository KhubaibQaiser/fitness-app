import Animated from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { GD_FORM, GD_ICON_USES, GD_REVEAL_SHAPES, gdRevealState } from '@gymos/ui';
import { GdPressable } from '../gd-pressable/gd-pressable';
import { useGdFormColors } from '../use-gd-form-colors';
import { useGdSlash } from '../use-gd-slash.native';
import type { GdPasswordRevealProps } from './gd-reveal-props';

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** Native: the password reveal (9.12). The slash's `strokeDashoffset` is an animated prop (240 ms `out`). Web: `gd-password-reveal.tsx`. */
export const GdPasswordReveal = ({ shown, onToggle }: GdPasswordRevealProps) => {
  const state = gdRevealState(shown);
  const color = useGdFormColors().c.ink2;
  const animatedProps = useGdSlash(state.slashOffset);
  const { size, stroke } = GD_ICON_USES.default;
  return (
    <GdPressable
      accessibilityRole="togglebutton"
      aria-label={state.label}
      accessibilityState={{ checked: state.pressed }}
      onPress={onToggle}
      fill
      style={{
        position: 'absolute',
        end: GD_FORM.reveal.end,
        top: GD_FORM.reveal.top,
        width: GD_FORM.reveal.size,
        height: GD_FORM.reveal.size,
        zIndex: 1,
      }}
      contentStyle={{
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: GD_FORM.reveal.radius,
      }}
    >
      <Svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke={color}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {GD_REVEAL_SHAPES.outline.map((s) =>
          s.kind === 'path' ? (
            <Path key={s.d} d={s.d} />
          ) : (
            <Circle key={`${s.cx}-${s.cy}`} cx={s.cx} cy={s.cy} r={s.r} />
          ),
        )}
        <AnimatedPath
          d={GD_REVEAL_SHAPES.slash}
          strokeDasharray={[GD_FORM.reveal.slashLength, GD_FORM.reveal.slashLength]}
          animatedProps={animatedProps}
        />
      </Svg>
    </GdPressable>
  );
};
