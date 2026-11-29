'use client';

import { View, type ViewProps } from 'react-native';

/**
 * Wraps the content that scrolls under the glass. Web and iOS blur whatever is behind a surface, so
 * here it is a plain flex view; Android (`blur-target.android.tsx`) needs the `BlurTargetView`. Keep
 * glass surfaces outside it, as siblings drawn above.
 */
export const GlassTarget = ({ style, ...rest }: ViewProps) => (
  <View style={[{ flex: 1 }, style]} {...rest} />
);
