import { Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { GlassDeckSky } from '@gymos/ui';
import { GdButton } from '../../glass-deck/gd-button';
import { GdScreenScroll } from '../../glass-deck/gd-screen-scroll';
import { AuthThemeToggle } from '../auth/auth-theme-toggle';
import { NotFoundNativeDeck } from './not-found-native-deck.native';
import {
  NOT_FOUND_BUTTON_GAP,
  NOT_FOUND_COPY,
  NOT_FOUND_PAD,
  type NotFoundPlacement,
} from './not-found-spec';
import { useNotFoundNative } from './use-not-found-native.native';

/**
 * Native: the Glass Deck 404 (inbox design.md 5.12, 5.13; plan Q14): drawn at the app root, the window with no
 * dock, signed in and out alike, on the sky (no veil). The deck with its top card missing, "404", the title, one
 * line and the ways back; signed out also the wordmark and the theme button. `placement` is web's (the old
 * panel's `main`); native has one placement. Web: `not-found-deck-screen.tsx`.
 */
export const NotFoundDeckScreen = ({
  signedIn,
}: {
  signedIn: boolean;
  placement?: NotFoundPlacement | undefined;
}) => {
  const m = useNotFoundNative(signedIn);
  const a = m.area;
  return (
    <View style={{ flex: 1, overflow: 'hidden' }}>
      <GlassDeckSky />
      {signedIn ? null : (
        <>
          <Animated.Text style={[m.wordmark, m.deal.wordmark]}>
            {NOT_FOUND_COPY.wordmark}
          </Animated.Text>
          <Animated.View
            pointerEvents="box-none"
            style={[{ position: 'absolute', inset: 0, zIndex: 3 }, m.deal.theme]}
          >
            <AuthThemeToggle />
          </Animated.View>
        </>
      )}
      <Animated.View
        style={[
          {
            position: 'absolute',
            top: a.top,
            bottom: a.bottom,
            start: a.start,
            end: a.end,
            zIndex: 2,
          },
          m.deal.area,
        ]}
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
            <NotFoundNativeDeck m={m} />
            <Animated.View style={m.deal.title}>
              <Text accessibilityRole="header" style={m.text.title}>
                {NOT_FOUND_COPY.title}
              </Text>
            </Animated.View>
            <Animated.View style={m.deal.line}>
              <Text style={m.text.line}>{NOT_FOUND_COPY.line}</Text>
            </Animated.View>
            <Animated.View
              style={[
                {
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  justifyContent: 'center',
                  gap: NOT_FOUND_BUTTON_GAP,
                  marginTop: m.sizes.buttonsAbove,
                },
                m.deal.buttons,
              ]}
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
            </Animated.View>
          </View>
        </GdScreenScroll>
      </Animated.View>
    </View>
  );
};
