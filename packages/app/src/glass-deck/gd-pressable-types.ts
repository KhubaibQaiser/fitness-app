import type { ReactNode } from 'react';
import type { PressableProps, ViewStyle } from 'react-native';

export type GdPressableProps = Omit<
  PressableProps,
  'style' | 'children' | 'onPressIn' | 'onPressOut'
> & {
  /** Layout: size, flex, margin. Not scaled by the press on native, where the content is the inner view. */
  style?: ViewStyle | undefined;
  /** Look: fill, radius, padding, alignment. Scaled by the press. */
  contentStyle?: ViewStyle | undefined;
  /**
   * Native only: the content grows to fill the pressable (`flexGrow: 1`). Pass it only where `style` sizes
   * the pressable (a set height, or `flex` or `flexGrow` in its parent). Without it the content takes its own
   * size, as React Native lays out a Pressable's children: a `flexGrow` child of a pressable with no set
   * height grows into whatever height its ancestors offer, under Yoga's legacy `StretchFlexBasis`, which
   * React Native turns on (#549). The web ignores it: there the content style is the pressable's own.
   */
  fill?: boolean;
  /** Extra touch height above and below (the quiet tabs keep a 44 px target). */
  hitSlopY?: number;
  /** Read by assistive technology as the current page (the dock) or the current item (Today's token, 7). */
  'aria-current'?: 'page' | 'step' | 'true';
  children: ReactNode;
};
