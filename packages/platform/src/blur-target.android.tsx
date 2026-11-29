import { BlurTargetView } from 'expo-blur';
import { useRef, type ComponentRef } from 'react';
import type { View, ViewProps } from 'react-native';
import { GlassTargetContext } from './blur-target-context';

/**
 * Android: the content under the glass, as the `BlurTargetView` every `GlassSurface` inside this
 * context blurs (expo-blur on SDK 55+). Keep glass surfaces outside it, as siblings drawn above.
 */
export const GlassTarget = ({ style, children, ...rest }: ViewProps) => {
  const target = useRef<ComponentRef<typeof View>>(null);
  return (
    <GlassTargetContext.Provider value={target}>
      <BlurTargetView ref={target} style={[{ flex: 1 }, style]} {...rest}>
        {children}
      </BlurTargetView>
    </GlassTargetContext.Provider>
  );
};
