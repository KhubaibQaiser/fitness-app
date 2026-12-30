import { Text, View } from 'react-native';
import { GlassDeckSurface } from '@gymos/platform';
import { GdOfflinePill } from '../../glass-deck/gd-offline-pill';
import { GdScreenScroll } from '../../glass-deck/gd-screen-scroll/gd-screen-scroll';
import { accountBlocks } from './components/account-blocks.native';
import { AccountFold } from './components/account-fold.native';
import { AccountRise } from './components/account-rise.native';
import { AccountSignOutSheet } from './components/account-sign-out-sheet/account-sign-out-sheet.native';
import { useAccountNativeScreen } from './use-account-native-screen.native';

/**
 * Glass Deck Account on iPhone (docs/revamp/design/account/design.md), the phone layout at every width (O409):
 * one column 12 under the safe area with 16 px gutters (max 520), scrolling with its title; the offline pill;
 * one pane of mid glass (radius 28, padding 12, gap 8) holding the who block and the wells. The tab draws the
 * sky (O421) and the shell the dock. Web: `account-screen.tsx`.
 */
export const AccountScreen = ({
  visit = 0,
}: {
  /** How many times the route has come into focus; each new one plays the entrance (7.1). */
  visit?: number;
} = {}) => {
  const { m, look, top, rising } = useAccountNativeScreen(visit);
  const blocks = accountBlocks(m);
  return (
    <View style={{ flex: 1, overflow: 'hidden' }}>
      {/* ponytail: no veil yet (design 3.6). Once lane 1's `veil` prop on the native GlassDeckSky lands (draft PR
          569), draw <GlassDeckSky veil /> full-bleed here, as Clients does. */}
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
          <AccountFold open={m.offline} reduced={m.reduced}>
            <View style={{ paddingBottom: 12, alignItems: 'flex-start' }}>
              <GdOfflinePill words="Offline. Showing the last update." />
            </View>
          </AccountFold>
          <View testID="account-block-pane" accessibilityState={{ busy: m.loading }}>
            <GlassDeckSurface depth="mid" radius={28} style={{ padding: 12, gap: 8 }}>
              {blocks.map((block, i) => (
                <AccountRise key={block.key} index={i} rising={rising} reduced={m.reduced}>
                  {block.node}
                </AccountRise>
              ))}
            </GlassDeckSurface>
          </View>
        </GdScreenScroll>
      </View>
      <AccountSignOutSheet m={m} />
    </View>
  );
};
