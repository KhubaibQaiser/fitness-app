'use client';

import { useId } from 'react';
import { Text, View } from 'tamagui';
import { GlassDeckSurface } from '@gymos/platform';
import { GD_GLASS_STYLE_HREF, GlassDeckSky, glassDeckWebCss } from '@gymos/ui';
import { GdEmptyNote } from '../../glass-deck/gd-empty-note';
import { GdOfflinePill } from '../../glass-deck/gd-offline-pill';
import { GdScreen } from '../../glass-deck/gd-screen';
import { GdScreenScroll } from '../../glass-deck/gd-screen-scroll';
import { AccountAboutWell } from './account-about-well';
import { AccountDeviceWell } from './account-device-well';
import { AccountMealWell } from './account-meal-well';
import { AccountProfileWell } from './account-profile-well';
import { AccountSecurityWell } from './account-security-well';
import { AccountSignOutSheet } from './account-sign-out-sheet';
import { AccountUnitsWell } from './account-units-well';
import { ACCOUNT_STYLE_HREF, accountWebCss } from './account-web-css';
import { AccountWho } from './account-who';
import { useAccountDeck } from './use-account-deck';

const HIDDEN = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  opacity: 0,
} as const;

/**
 * Glass Deck Account (docs/revamp/design/account/design.md), web: the veiled sky, one column that scrolls with
 * its title (the document on phone web, ADR-0025), the offline pill, and one pane of mid glass holding the who block and the wells; the sign-out-all
 * sheet and one live region. The navigation is the shell's. Not built yet, by the owner's pick: the photo
 * upload and the change-password form, which wait for their routes.
 */
export const AccountScreen = () => {
  const { m, motion } = useAccountDeck();
  const titleId = useId();
  const root = ['gd-account', m.reduced ? 'rm' : null].filter(Boolean).join(' ');
  return (
    <GdScreen className={root} data-gd-mode={m.theme}>
      <style href={GD_GLASS_STYLE_HREF} precedence="default">
        {glassDeckWebCss()}
      </style>
      <style href={ACCOUNT_STYLE_HREF} precedence="default">
        {accountWebCss()}
      </style>
      <GlassDeckSky veil />
      {m.mounted ? (
        <View className="app">
          <View aria-labelledby={titleId} className="col" data-gd-col="">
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
                  <AccountSecurityWell m={m} />
                  <AccountAboutWell />
                </GlassDeckSurface>
              </View>
            </GdScreenScroll>
          </View>
        </View>
      ) : null}
      <AccountSignOutSheet m={m} />
      <View aria-live="polite" style={HIDDEN}>
        <Text>{m.say}</Text>
      </View>
    </GdScreen>
  );
};
