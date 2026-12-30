'use client';

import type { ReactNode } from 'react';
import { View } from 'tamagui';
import { GD_GLASS_STYLE_HREF, GlassDeckSky, glassDeckWebCss } from '@gymos/ui';
import { CHECK_IN_STYLE_HREF, checkInWebCss } from '../check-in-web-css';

/**
 * The check-in screen's ground: its styles and the veiled sky, under the screen's content. Alone, it is what the
 * screen draws before it mounts, so it is also the check-in routes' `loading.tsx` in the static shell, where the
 * client id is not known yet (ADR-0028 W4).
 */
export const CheckInSky = ({
  reduced = false,
  children,
}: {
  reduced?: boolean;
  children?: ReactNode;
}) => (
  <View className={reduced ? 'gd-checkin rm' : 'gd-checkin'}>
    <style href={GD_GLASS_STYLE_HREF} precedence="default">
      {glassDeckWebCss()}
    </style>
    <style href={CHECK_IN_STYLE_HREF} precedence="default">
      {checkInWebCss()}
    </style>
    <GlassDeckSky veil />
    {children}
  </View>
);
