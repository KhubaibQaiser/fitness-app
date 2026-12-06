import { GD_SKELETON, GLASS_TINTS, useGlassDeckMode } from '@gymos/ui';

/** A skeleton block's fill and radius (9.8): the `field` tint, radius 8. */
export const useGdSkeletonFill = () => ({
  backgroundColor: GLASS_TINTS[useGlassDeckMode()].field,
  borderRadius: GD_SKELETON.radius,
});
