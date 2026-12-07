import type { ReactNode } from 'react';
import { View } from 'react-native';
import { GlassDeckSky, type GlassDeckMode } from '@gymos/ui';

/** Native: the screen and the sky behind everything. The top veil keeps the shared height (build log). */
export const AuthFrame = ({ children }: { mode: GlassDeckMode; children: ReactNode }) => (
  <View style={{ flex: 1 }}>
    <GlassDeckSky />
    {children}
  </View>
);
