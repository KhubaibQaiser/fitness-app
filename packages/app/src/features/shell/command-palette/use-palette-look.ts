'use client';

import { gdWellShadowWith, useGdColors } from '@gymos/ui';

export const usePaletteLook = () => {
  const c = useGdColors();
  return { c, wellShadow: gdWellShadowWith(c) };
};
