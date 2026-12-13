'use client';

import type { ReactNode } from 'react';
import { View } from 'tamagui';
import { GlassDeckSky, type GlassDeckMode } from '@gymos/ui';
import { HANDOFF } from '../handoff/handoff-spec';
import { AUTH_STYLE_HREF, authWebCss } from './auth-web-css';

/** The doc's one layer over the sky, as tall as the window (`dvh` is outside React Native's types). */
const WINDOW = { position: 'relative', height: '100dvh', overflow: 'hidden' } as unknown as {
  height: '100%';
};

/** Web: the window, the sky behind everything and auth's stylesheet (auth design.md 3, 3.6). Native: `.native.tsx`. */
/** Over Today's route while the hand-off runs (7.9): the same window, out of the page's flow. */
const OVER = {
  ...WINDOW,
  position: 'fixed',
  top: 0,
  start: 0,
  end: 0,
  zIndex: HANDOFF.zIndex,
} as unknown as {
  height: '100%';
};

export const AuthFrame = ({
  mode,
  over = false,
  children,
}: {
  mode: GlassDeckMode;
  /** Today's route is mounted under the screen: the hand-off into it has begun. */
  over?: boolean;
  children: ReactNode;
}) => (
  <View className={`gd-auth gd-auth-${mode} gd-window-h`} style={over ? OVER : WINDOW}>
    <style href={AUTH_STYLE_HREF} precedence="default">
      {authWebCss()}
    </style>
    <GlassDeckSky />
    {children}
  </View>
);
