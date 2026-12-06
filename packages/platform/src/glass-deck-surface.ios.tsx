import { BlurView } from 'expo-blur';
import { StyleSheet } from 'react-native';
import { GlassSurfaceBase } from '@gymos/ui';
import { IOS_MATERIAL } from './blur-ios-material';
import { useGlassMode } from './blur-look';
import { useGlassDeckLook } from './glass-deck-look';
import type { GlassDeckSurfaceProps } from './glass-deck-surface-types';

export type { GlassDeckSurfaceProps } from './glass-deck-surface-types';

/**
 * iOS: the system material under the Glass Deck tint, as the Floodlight chrome does (`blur-surface.ios`),
 * at full intensity. Mid glass takes the chrome material and near glass the sheet material. Far glass has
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
            intensity={100}
            style={StyleSheet.absoluteFill}
          />
        )
      }
      {...rest}
    />
  );
};
