import { GD_RADIUS_ROUND, GD_SKELETON, useGdColors } from '@gymos/ui';

/** A skeleton block's fill and radius (9.8): the `field` tint, radius 8. */
export const useGdSkeletonFill = (round = false) => ({
  backgroundColor: useGdColors().field,
  borderRadius: round ? GD_RADIUS_ROUND : GD_SKELETON.radius,
});
