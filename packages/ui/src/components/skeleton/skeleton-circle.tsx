'use client';

import { Skeleton } from './skeleton';

export const SkeletonCircle = ({ size }: { size: number }) => (
  <Skeleton width={size} height={size} borderRadius={999} />
);
