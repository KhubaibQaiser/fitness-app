'use client';

import type { ReactNode } from 'react';
import { View } from 'tamagui';
import { GlassDeckSky, type GlassDeckMode } from '@gymos/ui';
import { AUTH_STYLE_HREF, authWebCss } from './auth-web-css';

/** The doc's one layer over the sky, as tall as the window (`dvh` is outside React Native's types). */
const WINDOW = { position: 'relative', height: '100dvh', overflow: 'hidden' } as unknown as {
  height: '100%';
};

/** Web: the window, the sky behind everything and auth's stylesheet (auth design.md 3, 3.6). Native: `.native.tsx`. */
export const AuthFrame = ({ mode, children }: { mode: GlassDeckMode; children: ReactNode }) => (
  <View className={`gd-auth gd-auth-${mode}`} style={WINDOW}>
    <style href={AUTH_STYLE_HREF} precedence="default">
      {authWebCss()}
    </style>
    <GlassDeckSky />
    {children}
  </View>
);
