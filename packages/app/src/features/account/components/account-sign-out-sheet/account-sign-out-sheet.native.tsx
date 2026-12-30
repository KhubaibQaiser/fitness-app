import { View } from 'react-native';
import { GD_BUTTON } from '@gymos/ui';
import { GdButton } from '../../../../glass-deck/gd-button/gd-button';
import { GdSheet } from '../../../../glass-deck/gd-sheet/gd-sheet.native';
import type { AccountModel } from '../../use-account-screen';
import { AccountErrorLine } from '../account-error-line/account-error-line.native';

/**
 * Native: the sign-out-all sheet (Account 5.18): the shared sheet, "Stay signed in" then "Sign out everywhere",
 * stacked and full width, 8 apart; the failure line 12 under the hint. The native sheet's `Modal` holds the
 * focus, so no first-button focus is passed (`gd-sheet.native.tsx`). Web: `account-sign-out-sheet.tsx`.
 */
export const AccountSignOutSheet = ({ m }: { m: AccountModel }) => {
  const error = m.sheetOpen ? m.signOutError || undefined : undefined;
  return (
    <GdSheet
      open={m.sheetOpen}
      onClose={m.closeSheet}
      title="Sign out of all devices?"
      hint="Every session ends at once, on this device too. You will sign in again here."
    >
      <AccountErrorLine inSheet text={error} />
      <View style={{ paddingTop: 24, gap: 8 }}>
        <GdButton kind="cancel" label="Stay signed in" onPress={m.closeSheet} />
        <GdButton
          kind="primary"
          label="Sign out everywhere"
          onPress={m.signOutAll}
          form={{ phase: m.signingOut ? 'waiting' : 'idle', waitingLabel: 'Signing out…' }}
          box={{ height: GD_BUTTON.actHeight, radius: GD_BUTTON.actRadius }}
        />
      </View>
    </GdSheet>
  );
};
