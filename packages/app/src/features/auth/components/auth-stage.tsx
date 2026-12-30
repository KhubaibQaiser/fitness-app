'use client';

import { ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import { GdFormPanel } from '../../../glass-deck/gd-form-panel/gd-form-panel';
import type { AuthBase } from '../auth-copy';
import { AUTH } from '../auth-spec';
import { useAuthScreen } from '../use-auth-screen';
import { AuthBrand } from './auth-brand';
import { AuthForm } from './auth-form';
import { AuthFrame } from './auth-frame/auth-frame';
import { AuthHandoffCover } from './auth-handoff-cover';
import { AuthLive } from './auth-live';
import { AUTH_HEADING_ID } from './auth-sentence';
import { AuthThemeToggle } from './auth-theme-toggle';

/** The layer scrolls inside itself and hands no scroll to the page (auth design.md 3). Web only. */
const CONTAIN: ViewStyle & { overscrollBehavior: 'contain' } = { overscrollBehavior: 'contain' };

/**
 * The auth screen's layout (auth design.md 3): one scrolling layer over the sky. Phone: the brand, then the
 * panel, in a column 520 wide at most, its top padding set by the fit rule. Desktop: the two side by side as
 * one pair centred in the window, the brand centred on the panel, never cut off at the top.
 */
export const AuthStage = ({
  route,
  onRoute,
}: {
  route: AuthBase;
  onRoute: (base: AuthBase) => void;
}) => {
  const a = useAuthScreen(route, onRoute);
  const { breakpoint } = a.look;
  // The server and the first client render draw only the sky: the layout depends on the window's width.
  if (a.load.phase === null) return <AuthFrame>{null}</AuthFrame>;
  const { handoff } = a;
  const phone = breakpoint === 'phone';
  const d = breakpoint === 'compact' ? AUTH.compact : AUTH.desktop;
  return (
    <AuthFrame over={handoff.over}>
      {/* First in the tab order, as it is first on screen. */}
      <AuthThemeToggle />
      <ScrollView
        ref={a.scroller}
        style={[StyleSheet.absoluteFill, CONTAIN]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={
          phone
            ? {
                width: '100%',
                maxWidth: AUTH.phone.maxWidth,
                alignSelf: 'center',
                paddingTop: a.fit.top,
                paddingHorizontal: AUTH.phone.gutter,
                paddingBottom: a.insets.bottom + AUTH.phone.bottom,
              }
            : {
                flexGrow: 1,
                flexDirection: 'row',
                justifyContent: 'center',
                alignItems: 'center',
                columnGap: d.gap,
                padding: d.padding,
                paddingTop: a.fit.top,
              }
        }
      >
        <AuthBrand sentence={a.sentence} brandRef={a.fit.brand} onLayout={a.fit.onBrandLayout} />
        <View
          ref={a.dealt}
          style={
            phone
              ? { marginTop: AUTH.phone.panelTop }
              : { flexBasis: d.panel, flexShrink: breakpoint === 'compact' ? 1 : 0, minWidth: 0 }
          }
        >
          <GdFormPanel
            contentKey={a.state.view}
            direction={a.state.direction}
            labelledBy={AUTH_HEADING_ID}
            ready={a.settled && !handoff.flying}
            panelRef={a.panel}
            {...(handoff.flying ? { cover: <AuthHandoffCover /> } : {})}
          >
            <AuthForm a={a} />
          </GdFormPanel>
        </View>
      </ScrollView>
      <AuthLive live={a.state.live} alert={a.state.alert} />
    </AuthFrame>
  );
};
