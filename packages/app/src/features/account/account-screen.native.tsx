import { Text, View } from 'react-native';
import { GlassDeckSurface } from '@gymos/platform';
import { GdEmptyNote } from '../../glass-deck/gd-empty-note';
import { GdOfflinePill } from '../../glass-deck/gd-offline-pill';
import { GdScreenScroll } from '../../glass-deck/gd-screen-scroll';
import { AccountAboutWell } from './account-about-well.native';
import { AccountDeviceWell } from './account-device-well.native';
import { AccountMealWell } from './account-meal-well.native';
import { AccountProfileWell } from './account-profile-well.native';
import { AccountSecurityWell } from './account-security-well.native';
import { AccountSignOutSheet } from './account-sign-out-sheet.native';
import { AccountUnitsWell } from './account-units-well.native';
import { AccountWho } from './account-who.native';
import { useAccountNativeScreen } from './use-account-native-screen.native';

/**
 * Glass Deck Account on iPhone (docs/revamp/design/account/design.md), the phone layout at every width (O409):
 * one column 12 under the safe area with 16 px gutters (max 520), scrolling with its title; the offline pill;
 * one pane of mid glass (radius 28, padding 12, gap 8) holding the who block and the wells. The tab draws the
 * sky (O421) and the shell the dock. Web: `account-screen.tsx`.
 */
export const AccountScreen = () => {
  const { m, look, top } = useAccountNativeScreen();
  return (
    <View style={{ flex: 1, overflow: 'hidden' }}>
      {/* ponytail: no veil yet (design 3.6). Once lane 1's `veil` prop on the native GlassDeckSky lands (branch
          feature/native-c2-clients-screen, no PR yet), draw <GlassDeckSky veil /> full-bleed here, as Clients does. */}
      <View
        style={{
          flex: 1,
          width: '100%',
          maxWidth: 520,
          alignSelf: 'center',
          paddingTop: top + 12,
          paddingHorizontal: 16,
        }}
      >
        <GdScreenScroll>
          <View
            testID="account-block-head"
            style={{ flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingBottom: 12 }}
          >
            <Text accessibilityRole="header" style={look.title}>
              Account
            </Text>
          </View>
          {m.offline ? (
            <View style={{ paddingBottom: 12, alignItems: 'flex-start' }}>
              <GdOfflinePill words="Offline. Showing the last update." />
            </View>
          ) : null}
          <View testID="account-block-pane" accessibilityState={{ busy: m.loading }}>
            <GlassDeckSurface depth="mid" radius={28} style={{ padding: 12, gap: 8 }}>
              {m.failed ? (
                <GdEmptyNote
                  inFlow
                  icon="alert"
                  title="Can't load your account"
                  line="Check your connection, then try again."
                  action={{ label: 'Try again', onPress: m.retry }}
                />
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
      <AccountSignOutSheet m={m} />
    </View>
  );
};
