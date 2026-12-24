import type { ComponentProps, ReactNode } from 'react';
import type { Text, YStack } from 'tamagui';

/** Shared by each primitive's web (`.tsx`, CSS) and native (`.native.tsx`, Reanimated) file. */

type TextProps = ComponentProps<typeof Text>;

export type RollingNumberProps = {
  value: number;
  /** Defaults to `String(value)`. Digits roll; every other character swaps. */
  format?: (value: number) => string;
  /** False when the coach didn't cause the change (refetch, navigation): swap with no roll or wash. */
  animate?: boolean;
  /** `fast` for small counts, `slow` for large numbers (motion.md §3.1). */
  duration?: 'fast' | 'base' | 'slow';
  fontSize?: number;
  /** Column height. Defaults to 1.25 × fontSize. */
  lineHeight?: number;
  fontFamily?: TextProps['fontFamily'];
  fontWeight?: TextProps['fontWeight'];
  color?: TextProps['color'];
};

export type DrawPathProps = {
  d: string;
  stroke: string;
  strokeWidth?: number;
  strokeLinecap?: 'butt' | 'round' | 'square';
  strokeLinejoin?: 'miter' | 'round' | 'bevel';
  /** False renders the finished stroke (a revisit; draw-ins play once per session). */
  animate?: boolean;
  timing?: DrawPathTiming;
};

export type DrawPathTiming = {
  ms: number;
  delayMs: number;
  bezier: readonly [number, number, number, number];
};

export type MotionChildrenProps = { children: ReactNode };

export type RevealProps = {
  children: ReactNode;
  /** The surface the content sits on, so the cover reads as part of it. Defaults to `bgSurface`. */
  coverColor?: ComponentProps<typeof YStack>['backgroundColor'];
};

export type PressScaleProps = {
  children: ReactNode;
  onPress?: () => void;
  /** 0.97 for buttons, 0.98 for cards. */
  variant?: 'button' | 'card';
  disabled?: boolean;
  /** The accessible name when the children don't give one. */
  label?: string;
  role?: 'button' | 'link';
};

export type SkeletonCrossfadeProps = {
  loading: boolean;
  skeleton: ReactNode;
  children: ReactNode;
};
