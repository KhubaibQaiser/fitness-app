'use client';

import type { ReactNode } from 'react';
import { I18nManager } from 'react-native';
import { isWeb, YStack } from 'tamagui';
import { MIRROR_CLASS } from '../../../../../../field-css';

/** Flips a directional icon in RTL: web through `MIRROR_CLASS` under `dir="rtl"`, native by layout direction. */
export const RtlMirror = ({ children }: { children: ReactNode }) => (
  <YStack
    {...(isWeb
      ? { className: MIRROR_CLASS }
      : { transform: [{ scaleX: I18nManager.isRTL ? -1 : 1 }] })}
  >
    {children}
  </YStack>
);
