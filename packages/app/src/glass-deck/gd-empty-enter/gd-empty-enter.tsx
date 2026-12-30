'use client';

import { View } from 'react-native';
import type { GdEnterProps } from '../gd-enter-types';
import { useGdEmptyEnter } from './use-gd-empty-enter';

/** Web: the empty note's arrival (9.7): opacity 240 ms, scale .96 to 1 over 440 ms on the card curve. Native: `.native.tsx`. */
export const GdEmptyEnter = ({ children, style }: GdEnterProps) => (
  <View ref={useGdEmptyEnter()} style={style}>
    {children}
  </View>
);
