'use client';

import { Text, View, type ViewStyle } from 'react-native';
import { View as Box } from 'tamagui';
import { GlassDeckSky } from '@gymos/ui';
import { GdButton } from '../../glass-deck/gd-button';
import { GdScreenScroll } from '../../glass-deck/gd-screen-scroll';
import { AuthThemeToggle } from '../auth/auth-theme-toggle';
import { NotFoundDeck } from './not-found-deck';
import {
  NOT_FOUND_BUTTON_GAP,
  NOT_FOUND_COPY,
  NOT_FOUND_PAD,
  type NotFoundPlacement,
} from './not-found-spec';
import {
  NOT_FOUND_RING_CLASS,
  NOT_FOUND_SKY_CLASS,
  NOT_FOUND_STYLE_HREF,
  notFoundWebCss,
} from './not-found-web-css';
import { useNotFoundScreen } from './use-not-found-screen';

const TITLE_ID = 'gd-not-found-title';

/** Signed out there is no shell: the window itself (`dvh` is outside React Native's types). */
const WINDOW = {
  position: 'relative',
  height: '100dvh',
  overflow: 'hidden',
} as unknown as ViewStyle;

/** The round veil behind the content (5.12): `vig` to 30% then clear, as the day-cleared hero's. Web only. */
const veil = (vig: string) =>
  ({
    position: 'absolute',
    top: '-30%',
    bottom: '-30%',
    start: '-45%',
    end: '-45%',
    zIndex: -1,
    borderRadius: '50%',
    backgroundImage: `radial-gradient(closest-side, ${vig} 30%, transparent)`,
    pointerEvents: 'none',
  }) as unknown as ViewStyle;

/**
 * The Glass Deck 404 (inbox design.md 5.12, 5.13): the deck with its top card missing on the sky (no veil, no vignette), the
 * title, one line and the ways back. Signed in it sits in the shell's main landmark with the dock; signed out
 * it is the window, with the wordmark and the theme button. Web; native: `not-found-deck-screen.native.tsx`.
 */
export const NotFoundDeckScreen = ({
  signedIn,
  placement = 'window',
}: {
  signedIn: boolean;
  /** `panel`: drawn inside the old panel's `main`, which already clears the sidebar, top bar and dock. */
  placement?: NotFoundPlacement | undefined;
}) => {
  const m = useNotFoundScreen(signedIn, placement);
  const a = m.area;
  return (
    <Box
      {...(signedIn ? {} : { role: 'main' as const })}
      className={NOT_FOUND_SKY_CLASS}
      style={signedIn ? { flex: 1, overflow: 'hidden' } : WINDOW}
    >
      <style href={NOT_FOUND_STYLE_HREF} precedence="default">
        {notFoundWebCss()}
      </style>
      <GlassDeckSky />
      {m.mounted && !signedIn ? (
        <>
          <Text ref={m.bind('wordmark')} style={m.wordmark}>
            {NOT_FOUND_COPY.wordmark}
          </Text>
          <View
            ref={m.bind('theme')}
            pointerEvents="box-none"
            style={{ position: 'absolute', inset: 0, zIndex: 3 }}
          >
            <AuthThemeToggle />
          </View>
        </>
      ) : null}
      {m.mounted ? (
        <View
          ref={m.bind('area')}
          role="region"
          aria-labelledby={TITLE_ID}
          style={{
            position: 'absolute',
            top: a.top,
            bottom: a.bottom,
            start: a.start,
            end: a.end,
            zIndex: 2,
          }}
        >
          <GdScreenScroll
            foot="none"
            contentContainerStyle={{
              flexGrow: 1,
              padding: NOT_FOUND_PAD,
              paddingTop: a.paddingTop,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <View style={{ alignItems: 'center', maxWidth: '100%' }}>
              <View aria-hidden style={veil(m.c.vig)} />
              <NotFoundDeck m={m} />
              <Text
                ref={m.bind('title')}
                role="heading"
                aria-level={1}
                nativeID={TITLE_ID}
                style={m.text.title}
              >
                {NOT_FOUND_COPY.title}
              </Text>
              <Text ref={m.bind('line')} style={m.text.line}>
                {NOT_FOUND_COPY.line}
              </Text>
              <Box
                ref={m.bind('buttons')}
                className={NOT_FOUND_RING_CLASS}
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  justifyContent: 'center',
                  gap: NOT_FOUND_BUTTON_GAP,
                  marginTop: m.sizes.buttonsAbove,
                }}
              >
                {m.actions.map((action) => (
                  <GdButton
                    key={action.href}
                    kind={action.kind}
                    label={action.label}
                    role="link"
                    onPress={() => m.go(action)}
                  />
                ))}
              </Box>
            </View>
          </GdScreenScroll>
        </View>
      ) : null}
    </Box>
  );
};
