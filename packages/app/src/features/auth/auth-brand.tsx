'use client';

import type { ComponentRef, RefObject } from 'react';
import { Text, View, type LayoutChangeEvent, type ViewStyle } from 'react-native';
import { AuthSentence } from './auth-sentence';
import { AUTH } from './auth-spec';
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

/**
 * The brand on the sky (auth design.md 5.1): the wordmark, a paragraph, and the sentence, left-aligned. The
 * theme toggle is not in it (5.6): it stands at the window's corner.
 */
export const AuthBrand = ({
  sentence,
  brandRef,
  onLayout,
}: {
  sentence: string;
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
    </View>
  );
};
