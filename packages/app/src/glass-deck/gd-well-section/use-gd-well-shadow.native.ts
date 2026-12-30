import { gdWellShadowNative, useGlassDeckMode } from '@gymos/ui';

/** Native: a field well's box shadow in the colours of the app's own mode. The web draws it from variables (`gdWellShadowWith`). */
export const useGdWellShadow = (layers: { edge?: string; focusRing?: string } = {}) =>
  gdWellShadowNative(useGlassDeckMode(), layers);
