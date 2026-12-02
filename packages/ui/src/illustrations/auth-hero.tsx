import type { CSSProperties } from 'react';
import type { AuthHeroProps, AuthHeroVariant } from './types';

/**
 * How wide the hero shows. The column is half the window below 1120 px and the window minus the 560 px form
 * above it, and cover on a tall window is set by its height, since the art is 3:4. The band spans the window.
 */
const SIZES: Record<AuthHeroVariant, string> = {
  column: 'max(50vw, calc(100vw - 560px), 75vh)',
  band: '100vw',
};

/** The sized files in `apps/web/public/auth/`. No 432 px file: only rare short 1× windows would pick it. */
const srcSet = (format: 'avif' | 'webp') =>
  `/auth/hero-648.${format} 648w, /auth/hero-864.${format} 864w`;

const FILL: CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  objectFit: 'cover',
  display: 'block',
};

/**
 * The auth hero on web: AVIF, else WebP, filling the box its screen gives it. Decorative, so the alt is
 * empty. It is the sign-in page's largest image, so it loads first.
 */
export const AuthHero = ({ variant, testID }: AuthHeroProps) => (
  <picture data-testid={testID}>
    <source type="image/avif" srcSet={srcSet('avif')} sizes={SIZES[variant]} />
    <img
      src="/auth/hero-864.webp"
      srcSet={srcSet('webp')}
      sizes={SIZES[variant]}
      alt=""
      fetchPriority="high"
      style={FILL}
    />
  </picture>
);
