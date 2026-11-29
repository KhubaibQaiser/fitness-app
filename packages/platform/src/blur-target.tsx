'use client';

import { useContext } from 'react';
import { View, type ViewProps } from 'react-native';
import { GlassTargetContext } from './blur-target-context';

/**
 * Wraps the content that scrolls under the glass. Web and iOS blur whatever is behind a surface, so
 * here it is a plain flex view; Android (`blur-target.android.tsx`) makes it the `BlurTargetView`.
 * It still requires a `GlassProvider` here, so a shell that works on web works on Android too.
 */
export const GlassTarget = ({ style, ...rest }: ViewProps) => {
  if (useContext(GlassTargetContext) === null)
    throw new Error('GlassTarget must sit inside a GlassProvider');
  return <View style={[{ flex: 1 }, style]} {...rest} />;
};
