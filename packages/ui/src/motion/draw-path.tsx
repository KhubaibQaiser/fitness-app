'use client';

import { Path } from 'react-native-svg';
import type { DrawPathProps } from './types';

/**
 * Web: `pathLength="1"` plus a CSS stroke-dashoffset animation, so the draw needs no measuring script.
 * Place it inside an `<Svg>`. Reduced motion shows the finished stroke with a 120 ms fade.
 */
export const DrawPath = ({
  d,
  stroke,
  strokeWidth = 2,
  strokeLinecap = 'round',
  strokeLinejoin = 'round',
  animate = true,
}: DrawPathProps) => (
  <Path
    d={d}
    fill="none"
    stroke={stroke}
    strokeWidth={strokeWidth}
    strokeLinecap={strokeLinecap}
    strokeLinejoin={strokeLinejoin}
    // The web Svg shim passes these to the DOM; react-native-svg's types don't list them.
    {...(animate ? { pathLength: 1, className: 'gymos-motion-draw' } : null)}
  />
);
