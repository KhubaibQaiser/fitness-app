import type { ComponentType } from 'react';
import type { TextStyle } from 'react-native';
import { GdRoll } from './gd-roll';

export type GdRollNativeProps = {
  value: string;
  /** Gives the type; the native roll needs its `lineHeight`. */
  style?: TextStyle;
  lineHeight: number;
  ready?: boolean;
};

/**
 * `GdRoll` as native callers use it, with a required line height. The bundler picks `gd-roll.native.tsx`
 * on native; the web variant accepts that same input and ignores native typography.
 */
export const GdRollNative: ComponentType<GdRollNativeProps> = GdRoll;
