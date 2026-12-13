import type { ReactNode } from 'react';
import type { ViewStyle } from 'react-native';

export type GdEnterProps = {
  children: ReactNode;
  style?: ViewStyle;
};

export type GdSpringEnterProps = GdEnterProps & {
  /** Where it starts: an offset from its place in px, and its scale (1 for none). */
  from: { x: number; y: number; scale: number };
  /** Wait this long first (ms). */
  delayMs?: number;
};
