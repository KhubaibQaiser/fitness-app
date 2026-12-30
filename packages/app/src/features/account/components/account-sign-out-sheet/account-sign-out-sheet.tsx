'use client';

import { useRef, type ComponentRef } from 'react';
import { View } from 'tamagui';
import { GD_BUTTON } from '@gymos/ui';
import { GdButton } from '../../../../glass-deck/gd-button/gd-button';
import { GdFailureLine } from '../../../../glass-deck/gd-failure-line/gd-failure-line';
import { GdSheet } from '../../../../glass-deck/gd-sheet/gd-sheet';
import type { AccountModel } from '../../use-account-screen';

/**
 * The sign-out-all sheet (Account 5.18): the shared sheet, its two buttons stacked and full width, "Stay
 * signed in" first and focused on opening, then "Sign out everywhere", whose words roll to "Signing out…". On
 * desktop the full-height sheet holds the buttons at its foot.
 */
export const AccountSignOutSheet = ({ m }: { m: AccountModel }) => {
  const buttons = useRef<ComponentRef<typeof View>>(null);
  // Focus goes to the sheet's first button, "Stay signed in" (5.18), which is drawn by the shared button.
  const stay = useRef({
    focus: () => {
      const container = buttons.current;
      if (container instanceof HTMLElement)
        container.querySelector<HTMLElement>('[role=button]')?.focus();
    },
  });
  const failure = m.sheetOpen ? m.signOutAllFailure : undefined;
  return (
    <GdSheet
      open={m.sheetOpen}
      onClose={m.closeSheet}
      title="Sign out of all devices?"
      hint="Every session ends at once, on this device too. You will sign in again here."
      initialFocus={stay}
    >
      {failure === undefined ? null : (
        <GdFailureLine id="account-sign-out-line" place="sheet" failure={failure} />
      )}
      {/* 8 apart (5.18); the box takes no extra 4 above the form primary. */}
      <View ref={buttons} marginTop="auto" paddingTop={24} gap={8}>
        <GdButton kind="cancel" label="Stay signed in" onPress={m.closeSheet} />
        <GdButton
          kind="primary"
          label={failure === undefined ? 'Sign out everywhere' : 'Try again'}
          onPress={m.signOutAll}
          form={{ phase: m.signingOut ? 'waiting' : 'idle', waitingLabel: 'Signing out…' }}
          box={{ height: GD_BUTTON.actHeight, radius: GD_BUTTON.actRadius }}
        />
      </View>
    </GdSheet>
  );
};
