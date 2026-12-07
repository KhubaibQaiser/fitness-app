'use client';

import type { ComponentRef, RefObject } from 'react';
import { Text, View, type LayoutChangeEvent, type ViewStyle } from 'react-native';
import { GD_SEGMENTED } from '@gymos/ui';
import { AuthSentence } from './auth-sentence';
import { AUTH } from './auth-spec';
import { AuthThemeSwitch } from './auth-theme-switch';
import { useAuthLook } from './use-auth-look';

/** The round veil behind the desktop brand (3.3): `inset: -110% -90%`, `vig` to 30% then clear. Web only. */
const veil = (vig: string) =>
  ({
    position: 'absolute',
    top: '-110%',
    bottom: '-110%',
    start: '-90%',
    end: '-90%',
    zIndex: -1,
    borderRadius: '50%',
    backgroundImage: `radial-gradient(closest-side, ${vig} 30%, transparent)`,
    pointerEvents: 'none',
  }) as unknown as ViewStyle;

const SWITCH_HEIGHT = GD_SEGMENTED.full.buttonMinHeight + 2 * GD_SEGMENTED.full.padding;

/**
 * The brand on the sky (auth design.md 5.1): the wordmark, a paragraph, and the sentence. On the phone it
 * also carries the theme switch at the column's end, its foot on the wordmark's foot so it clears the
 * sentence row (5.6, open point 17).
 */
export const AuthBrand = ({
  sentence,
  top,
  brandRef,
  onLayout,
}: {
  sentence: string;
  /** Where the brand starts, below the safe area: the phone's switch never rises nearer the top than 4 px. */
  top: number;
  brandRef: RefObject<ComponentRef<typeof View> | null>;
  onLayout: ((event: LayoutChangeEvent) => void) | undefined;
}) => {
  const { c, type, breakpoint } = useAuthLook();
  const phone = breakpoint === 'phone';
  const d = breakpoint === 'compact' ? AUTH.compact : AUTH.desktop;
  return (
    <View
      ref={brandRef}
      {...(onLayout === undefined ? {} : { onLayout })}
      style={
        phone
          ? { paddingHorizontal: AUTH.phone.brandInset }
          : { flexBasis: d.brand, flexShrink: 1, minWidth: 0 }
      }
    >
      {phone ? null : <View aria-hidden style={veil(c.vig)} />}
      <Text style={[type.wordmark, { color: c.inkSky }]}>GymOS</Text>
      <AuthSentence text={sentence} />
      {phone ? (
        <View
          style={{
            position: 'absolute',
            end: 0,
            top: Math.max(type.wordmark.lineHeight - SWITCH_HEIGHT, AUTH.themePhoneMinTop - top),
          }}
        >
          <AuthThemeSwitch />
        </View>
      ) : null}
    </View>
  );
};
