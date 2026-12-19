import { Text, View } from 'react-native';
import { GdRoll } from '@gymos/ui';
import { GdPressable } from '../../glass-deck/gd-pressable';
import { GdWellSection } from '../../glass-deck/gd-well-section';
import { AccountErrorLine } from './account-error-line.native';
import { useAccountLook } from './use-account-look.native';
import type { AccountModel } from './use-account-screen';

/**
 * Native: Security (Account 5.16): "Sign out" signs out at once, its words rolling to "Signing out…"; apart,
 * under a rule line, "Sign out of all devices" in `flag` opens the sheet. No change-password row yet (O322).
 * The content boxes carry their own height, so the press works with or without PR 558's `fill`. Web:
 * `account-security-well.tsx`.
 */
export const AccountSecurityWell = ({ m }: { m: AccountModel }) => {
  const s = useAccountLook();
  const words = m.signingOut ? 'Signing out…' : 'Sign out';
  return (
    <GdWellSection icon="lock" title="Security">
      <GdPressable
        accessibilityRole="button"
        accessibilityLabel={words}
        accessibilityState={{ busy: m.signingOut }}
        onPress={m.signingOut ? undefined : m.signOut}
        style={{ marginTop: 4 }}
        contentStyle={s.quiet(m.signingOut)}
      >
        <GdRoll value={words} lineHeight={20} style={s.quietWords} />
      </GdPressable>
      <AccountErrorLine text={m.signOutError || undefined} />
      <View style={s.apart}>
        <GdPressable
          accessibilityRole="button"
          accessibilityHint="Ends every session, on this device too."
          onPress={m.openSheet}
          contentStyle={{
            minHeight: 44,
            borderRadius: 12,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={s.danger}>Sign out of all devices</Text>
        </GdPressable>
        <Text style={s.dangerSmall}>Ends every session, on this device too.</Text>
      </View>
    </GdWellSection>
  );
};
