'use client';

import { YStack } from 'tamagui';
import { GLASS_CLASS, GLASS_STYLE_HREF } from '@gymos/ui';
import { useGlassCss, useGlassSurface, type GlassSurfaceProps } from './blur-look';

export type { GlassSurfaceProps } from './blur-look';

/**
 * Web glass (F3 requirement 1): the class and attributes the glass stylesheet keys on. The stylesheet
 * is rendered once (React hoists and dedupes it by `href`), so it is in the server HTML and the
 * `@supports` and media fallbacks hold before hydration. Native: `blur-surface.ios.tsx`, `.android.tsx`.
 */
export const GlassSurface = ({
  surface,
  overlay = 'none',
  children,
  ...rest
}: GlassSurfaceProps) => {
  // No backdrop-filter is the stylesheet's `@supports not` rule, not a JS check.
  const { tier, look, mode } = useGlassSurface(surface, overlay, false);
  const css = useGlassCss();
  return (
    <YStack
      className={GLASS_CLASS}
      data-glass-tier={tier}
      data-glass-look={look}
      data-glass-mode={mode}
      {...rest}
    >
      <style href={GLASS_STYLE_HREF} precedence="default">
        {css}
      </style>
      {children}
    </YStack>
  );
};
