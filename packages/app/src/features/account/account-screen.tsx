'use client';

import { useId } from 'react';
import { Text, View } from 'tamagui';
import { GlassDeckSurface } from '@gymos/platform';
import { GD_GLASS_STYLE_HREF, GlassDeckSky, glassDeckWebCss } from '@gymos/ui';
import { GdEmptyNote } from '../../glass-deck/gd-empty-note/gd-empty-note';
import { GdOfflinePill } from '../../glass-deck/gd-offline-pill';
import { GdScreenScroll } from '../../glass-deck/gd-screen-scroll/gd-screen-scroll';
import { ACCOUNT_STYLE_HREF, accountWebCss } from './account-web-css';
import { AccountAboutWell } from './components/account-about-well/account-about-well';
import { AccountDeviceWell } from './components/account-device-well/account-device-well';
import { AccountMealWell } from './components/account-meal-well/account-meal-well';
import { AccountPasswordSheet } from './components/account-password-sheet/account-password-sheet';
import { AccountProfileWell } from './components/account-profile-well/account-profile-well';
import { AccountSecurityWell } from './components/account-security-well/account-security-well';
import { AccountSignOutSheet } from './components/account-sign-out-sheet/account-sign-out-sheet';
import { AccountUnitsWell } from './components/account-units-well/account-units-well';
import { AccountWho } from './components/account-who/account-who';
import { useAccountDeck } from './use-account-deck';
import { useAccountPassword } from './use-account-password';

const HIDDEN = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  opacity: 0,
} as const;

/**
 * Glass Deck Account (docs/revamp/design/account/design.md), web: the veiled sky, one column that scrolls with
 * its title, the offline pill, and one pane of mid glass holding the who block and the wells; the
 * change-password and sign-out-all sheets and one live region. The navigation is the shell's. Not built yet,
 * by the owner's pick: the photo upload, which waits for its route.
 */
export const AccountScreen = () => {
  const { m, motion } = useAccountDeck();
  const pw = useAccountPassword();
  const titleId = useId();
  const root = ['gd-account', m.reduced ? 'rm' : null].filter(Boolean).join(' ');
  return (
    <View className={root}>
      <style href={GD_GLASS_STYLE_HREF} precedence="default">
        {glassDeckWebCss()}
      </style>
      <style href={ACCOUNT_STYLE_HREF} precedence="default">
        {accountWebCss()}
      </style>
      <GlassDeckSky veil />
      {m.mounted ? (
        <View className="app">
          <View aria-labelledby={titleId} className="col">
            <GdScreenScroll>
              <View testID="account-block-head" className="head">
                <Text render="h1" id={titleId} className="h1">
                  Account
                </Text>
              </View>
              <View className={m.offline ? 'offl on' : 'offl'}>
                <View>
                  <View className="offl-in">
                    <GdOfflinePill words="Offline. Showing the last update." />
                  </View>
                </View>
              </View>
              <View testID="account-block-pane" ref={motion.pane as never} aria-busy={m.loading}>
                <GlassDeckSurface depth="mid" radius={28} className="pane">
                  {m.failed ? (
                    <View className="note">
                      <GdEmptyNote
                        icon="alert"
                        title="Can't load your account"
                        line="Check your connection, then try again."
                        action={{ label: 'Try again', onPress: m.retry }}
                      />
                    </View>
                  ) : (
                    <>
                      <AccountWho m={m} />
                      <AccountProfileWell m={m} />
                      <AccountUnitsWell m={m} />
                    </>
                  )}
                  <AccountDeviceWell m={m} />
                  {m.failed ? null : <AccountMealWell onOpen={m.openMeals} />}
                  <AccountSecurityWell m={m} pw={pw} />
                  <AccountAboutWell />
                </GlassDeckSurface>
              </View>
            </GdScreenScroll>
          </View>
        </View>
      ) : null}
      <AccountPasswordSheet pw={pw} email={m.who?.email} />
      <AccountSignOutSheet m={m} />
      <View aria-live="polite" style={HIDDEN}>
        <Text key={m.sayCount}>{m.say}</Text>
      </View>
    </View>
  );
};
