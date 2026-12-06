import type { ReactNode } from 'react';
import type { ViewStyle } from 'react-native';

export type GdEnterProps = {
  children: ReactNode;
  style?: ViewStyle;
};

export type GdSpringEnterProps = GdEnterProps & {
  /** Where it starts, as an offset from its place in px. */
  from: { x: number; y: number };
  /** Wait this long first (ms). */
  delayMs?: number;
};
