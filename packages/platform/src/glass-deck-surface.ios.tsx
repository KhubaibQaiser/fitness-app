import { BlurView } from 'expo-blur';
import { StyleSheet } from 'react-native';
import { GLASS_IOS_BLUR_INTENSITY, GlassSurfaceBase } from '@gymos/ui';
import { IOS_MATERIAL } from './blur-ios-material';
import { useGlassDeckLook } from './glass-deck-look';
import type { GlassDeckSurfaceProps } from './glass-deck-surface-types';
import { useGlassMode } from './glass-mode.native';

export type { GlassDeckSurfaceProps } from './glass-deck-surface-types';

/**
 * iOS: the system material under the Glass Deck tint, as the Floodlight chrome does (`blur-surface.ios`),
 * at the owner's blur multiplier of full intensity (O265). Mid glass takes the chrome material and near glass the sheet material. Far glass has
 * no blur. Not run on a device yet: see build-log.md.
 */
export const GlassDeckSurface = ({ depth, ...rest }: GlassDeckSurfaceProps) => {
  const mode = useGlassMode();
  const look = useGlassDeckLook(false);
  return (
    <GlassSurfaceBase
      depth={depth}
      look={look}
      behind={
        depth === 'far' ? null : (
          <BlurView
            tint={IOS_MATERIAL[depth === 'mid' ? 'chrome' : 'sheet'][mode]}
            intensity={GLASS_IOS_BLUR_INTENSITY}
            style={StyleSheet.absoluteFill}
          />
        )
      }
      {...rest}
    />
  );
};
