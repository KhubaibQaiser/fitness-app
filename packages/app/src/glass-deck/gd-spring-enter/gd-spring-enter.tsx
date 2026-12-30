'use client';

import { View } from 'react-native';
import type { GdSpringEnterProps } from '../gd-enter-types';
import { useGdSpringEnter } from './use-gd-spring-enter';

/** Web: children that enter from an offset on the layout spring (the dock, tokens; 9.3, 10.5). Native: `.native.tsx`. */
export const GdSpringEnter = ({ children, style, from, delayMs = 0 }: GdSpringEnterProps) => (
  <View ref={useGdSpringEnter(from, delayMs)} style={style}>
    {children}
  </View>
);
