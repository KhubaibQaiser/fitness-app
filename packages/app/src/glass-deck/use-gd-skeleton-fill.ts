import { GD_SKELETON, useGdColors } from '@gymos/ui';

/** A skeleton block's fill and radius (9.8): the `field` tint, radius 8. */
export const useGdSkeletonFill = () => ({
  backgroundColor: useGdColors().field,
  borderRadius: GD_SKELETON.radius,
});
