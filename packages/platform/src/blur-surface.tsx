'use client';

import { YStack } from 'tamagui';
import { GLASS_CLASS, GLASS_STYLE_HREF, glassWebCss, tierOf } from '@gymos/ui';
import { useGlassLook, type GlassSurfaceProps } from './blur-look';

export type { GlassSurfaceProps } from './blur-look';

// The rules over the theme's CSS variables, which follow the `<html>` theme class. The same string every render.
const GLASS_CSS = glassWebCss((key) => `var(--${key})`);

/**
 * Web glass (F3 requirement 1): the class and attributes the glass stylesheet keys on. The stylesheet
 * is rendered once (React hoists and dedupes it by `href`), so it is in the server HTML and the
 * `@supports` and media fallbacks hold before hydration. The theme mode is not read here: the dark rules
 * key on the `<html>` theme class (ADR-0028 Decision 5.3), so a late-hydrating boundary matches the HTML. Native: `blur-surface.ios.tsx`, `.android.tsx`.
 */
export const GlassSurface = ({ surface, overlay, children, ...rest }: GlassSurfaceProps) => {
  // No backdrop-filter is the stylesheet's `@supports not` rule, not a JS check.
  const look = useGlassLook(surface, overlay, false);
  return (
    <YStack
      className={GLASS_CLASS}
      data-glass-tier={tierOf(surface)}
      data-glass-look={look}
      {...rest}
    >
      <style href={GLASS_STYLE_HREF} precedence="default">
        {GLASS_CSS}
      </style>
      {children}
    </YStack>
  );
};
