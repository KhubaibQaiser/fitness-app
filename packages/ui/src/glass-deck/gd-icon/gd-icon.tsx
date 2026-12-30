'use client';

import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { gdSvgPaint } from '../gd-svg-paint';
import type { GdIconName } from './gd-icon-shapes';
import { GD_ICON_USES, type GdIconUse } from './gd-icon-strokes';
import { useGdIconShapes } from './use-gd-icon-shapes';

export type GdIconProps = {
  name: GdIconName;
  /** Which use it is drawn for; sets the size and stroke (section 8). */
  use?: GdIconUse;
  /** The colour (`currentColor` in the doc): pass a token colour. */
  color: string;
};

/**
 * A Glass Deck icon. Hidden from assistive technology: an icon beside text is decoration, and an
 * icon-only control carries its own accessible name.
 */
export const GdIcon = ({ name, use = 'default', color }: GdIconProps) => {
  const shapes = useGdIconShapes(name);
  const { size, stroke } = GD_ICON_USES[use];
  return (
    <View aria-hidden>
      <Svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        {...gdSvgPaint({ stroke: color })}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {shapes.map((s) =>
          s.kind === 'path' ? (
            <Path key={s.d} d={s.d} />
          ) : (
            <Circle key={`${s.cx}-${s.cy}-${s.r}`} cx={s.cx} cy={s.cy} r={s.r} />
          ),
        )}
      </Svg>
    </View>
  );
};
