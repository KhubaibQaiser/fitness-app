'use client';

import { View } from 'tamagui';
import { GdRoll } from '@gymos/ui';
import { GdWellSection } from '../../glass-deck/gd-well-section';
import { AccountErrorLine } from './account-error-line';
import type { AccountModel } from './use-account-screen';

/**
 * Security (Account 5.16): "Sign out" signs out at once, its words rolling to "Signing out…"; apart, under a
 * rule line, "Sign out of all devices" in the flag ink opens the confirming sheet. The change-password row
 * waits for its route (header, O273), so it is not drawn yet and "Sign out" sits under the heading.
 */
export const AccountSecurityWell = ({ m }: { m: AccountModel }) => (
  <GdWellSection icon="lock" title="Security">
    <button
      type="button"
      className="qb"
      aria-busy={m.signingOut}
      onClick={m.signingOut ? undefined : m.signOut}
    >
      <GdRoll value={m.signingOut ? 'Signing out…' : 'Sign out'} />
    </button>
    <AccountErrorLine text={m.signOutError || undefined} />
    <View className="dz">
      <button type="button" className="dzb" aria-haspopup="dialog" onClick={m.openSheet}>
        Sign out of all devices
      </button>
      <small>Ends every session, on this device too.</small>
    </View>
  </GdWellSection>
);
