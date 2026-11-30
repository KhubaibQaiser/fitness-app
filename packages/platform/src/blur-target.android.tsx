import { BlurTargetView } from 'expo-blur';
import { useContext } from 'react';
import type { ViewProps } from 'react-native';
import { GlassTargetContext } from './blur-target-context';

/**
 * Android: the content under the glass, as the `BlurTargetView` the `GlassSurface`s under the same
 * `GlassProvider` blur (expo-blur on SDK 55+). Surfaces sit beside it, drawn above, not inside it.
 * One provider holds one target; nest a provider per scrolling area.
 */
export const GlassTarget = ({ style, children, ...rest }: ViewProps) => {
  const glass = useContext(GlassTargetContext);
  if (glass === null) throw new Error('GlassTarget must sit inside a GlassProvider');
  return (
    <BlurTargetView ref={glass.attach} style={[{ flex: 1 }, style]} {...rest}>
      {children}
    </BlurTargetView>
  );
};
