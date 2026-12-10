'use client';

import { useRef } from 'react';
import { View } from 'tamagui';
import { GD_BUTTON, GD_FORM } from '@gymos/ui';
import { GdButton } from '../../glass-deck/gd-button';
import { GdSheet } from '../../glass-deck/gd-sheet';
import { AccountErrorLine } from './account-error-line';
import type { AccountModel } from './use-account-screen';

/**
 * The sign-out-all sheet (Account 5.18): the shared sheet, its two buttons stacked and full width, "Stay
 * signed in" first and focused on opening, then "Sign out everywhere", whose words roll to "Signing out…". On
 * desktop the full-height sheet holds the buttons at its foot.
 */
export const AccountSignOutSheet = ({ m }: { m: AccountModel }) => {
  const buttons = useRef<HTMLElement>(null);
  // Focus goes to the sheet's first button, "Stay signed in" (5.18), which is drawn by the shared button.
  const stay = useRef({
    focus: () => buttons.current?.querySelector<HTMLElement>('[role=button]')?.focus(),
  });
  return (
    <GdSheet
      open={m.sheetOpen}
      onClose={m.closeSheet}
      title="Sign out of all devices?"
      hint="Every session ends at once, on this device too. You will sign in again here."
      initialFocus={stay}
    >
      <View className="serr">
        <AccountErrorLine text={m.sheetOpen ? m.signOutError || undefined : undefined} />
      </View>
      {/* 4 apart, plus the form primary's own 4 above it: the doc's 8 (5.18). */}
      <View ref={buttons as never} marginTop="auto" paddingTop={24} gap={4}>
        <GdButton kind="cancel" label="Stay signed in" onPress={m.closeSheet} />
        {/* The shared button's fault the auth form works round too: in a column of unset height its row
            collapses to the label, so its box gets the height. */}
        <View height={GD_FORM.go.extraTop + GD_BUTTON.actHeight}>
          <GdButton
            kind="primary"
            label="Sign out everywhere"
            onPress={m.signOutAll}
            form={{ phase: m.signingOut ? 'waiting' : 'idle', waitingLabel: 'Signing out…' }}
          />
        </View>
      </View>
    </GdSheet>
  );
};
