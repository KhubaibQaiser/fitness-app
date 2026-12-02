import { Image, StyleSheet } from 'react-native';
import hero from './auth-hero.webp';
import type { AuthHeroProps } from './types';

/**
 * The auth hero on native: one 864 px WebP, bundled by Metro from this folder, filling the box its screen
 * gives it. Decorative, so it is hidden from screen readers.
 */
export const AuthHero = ({ testID }: AuthHeroProps) => (
  <Image
    source={hero}
    resizeMode="cover"
    // iOS puts the asset's own 864×1152 size ahead of the style, so a set size is needed to cover the box.
    style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]}
    testID={testID}
    accessible={false}
    aria-hidden
  />
);
