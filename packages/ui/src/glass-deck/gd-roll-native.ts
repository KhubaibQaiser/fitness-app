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
 * `GdRoll` as native callers use it. One name serves both platforms and the bundler picks `gd-roll.native.tsx`,
 * whose props (a style and a line height) differ from the web file's, which TypeScript reads. The one cast lives
 * here, not in each native caller; it goes when the two files share a props type.
 */
export const GdRollNative = GdRoll as unknown as ComponentType<GdRollNativeProps>;
