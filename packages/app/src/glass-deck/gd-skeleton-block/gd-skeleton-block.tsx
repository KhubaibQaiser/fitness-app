'use client';

import { View } from 'react-native';
import { useGdBreath } from '../use-gd-breath';
import type { GdSkeletonBlockProps } from './gd-skeleton-block-types';
import { useGdSkeletonFill } from './use-gd-skeleton-fill';

/** Web: a skeleton block (9.8), `field` fill, radius 8, breathing. It is decoration. Native: `.native.tsx`. */
export const GdSkeletonBlock = ({ width, height, round }: GdSkeletonBlockProps) => (
  <View
    ref={useGdBreath()}
    aria-hidden
    style={{ ...(width === undefined ? {} : { width }), height, ...useGdSkeletonFill(round) }}
  />
);
