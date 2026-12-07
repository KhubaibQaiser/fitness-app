'use client';

import { View } from 'react-native';
import type { GdShakeProps } from './gd-shake-types';
import { useGdShake } from './use-gd-shake';

/** Web: shakes its children once when `trigger` goes up (shared design.md 9.15): a wrong password or code. Native: `.native.tsx`. */
export const GdShake = ({ trigger, children, style }: GdShakeProps) => (
  <View ref={useGdShake(trigger)} style={style}>
    {children}
  </View>
);
