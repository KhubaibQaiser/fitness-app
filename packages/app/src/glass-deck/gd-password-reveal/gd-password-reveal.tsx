'use client';

import Svg, { Circle, Path } from 'react-native-svg';
import {
  GD_FORM,
  GD_FORM_STYLE_HREF,
  GD_ICON_USES,
  GD_REVEAL_SHAPES,
  gdFormWebCss,
  gdRevealState,
  gdSvgPaint,
} from '@gymos/ui';
import { GdPressable } from '../gd-pressable/gd-pressable';
import { useGdFormColors } from '../use-gd-form-colors';
import type { GdPasswordRevealProps } from './gd-reveal-props';

/**
 * Web: the password reveal (9.12): a real button inside the well's end, 44 by 44, a 20 px eye whose slash draws
 * away while the password shows (240 ms `out`, by CSS). `aria-pressed` and the label follow the state. It
 * presses like every control. Native: `.native.tsx`.
 */
export const GdPasswordReveal = ({ shown, onToggle }: GdPasswordRevealProps) => {
  const state = gdRevealState(shown);
  const { c, reduced } = useGdFormColors();
  const { size, stroke } = GD_ICON_USES.default;
  return (
    <GdPressable
      role="button"
      aria-label={state.label}
      aria-pressed={state.pressed}
      onPress={onToggle}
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
      <style href={GD_FORM_STYLE_HREF} precedence="default">
        {gdFormWebCss()}
      </style>
      <Svg
        aria-hidden
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        {...gdSvgPaint({ stroke: c.ink2 })}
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
        <Path
          d={GD_REVEAL_SHAPES.slash}
          strokeDashoffset={state.slashOffset}
          // The web Svg shim passes these to the DOM (as the ring's arc does); the types don't list them.
          {...({ className: `gd-reveal-slash${reduced ? ' gd-rm' : ''}` } as object)}
        />
      </Svg>
    </GdPressable>
  );
};
