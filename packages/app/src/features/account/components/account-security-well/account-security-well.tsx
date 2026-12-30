'use client';

import { View } from 'tamagui';
import { GdIcon, GdRoll } from '@gymos/ui';
import { GdFailureLine } from '../../../../glass-deck/gd-failure-line/gd-failure-line';
import { GdWellSection } from '../../../../glass-deck/gd-well-section/gd-well-section';
import { PASSWORD_COPY } from '../../account-password';
import type { AccountPasswordModel } from '../../use-account-password';
import type { AccountModel } from '../../use-account-screen';
import { AccountErrorLine } from '../account-error-line/account-error-line';
import { useAccountFadeIn } from '../use-account-open';

/**
 * Security (Account 5.16): the "Change password" row opens its sheet; "Sign out" signs out at once, its words
 * rolling to "Signing out…"; apart, under a rule line, "Sign out of all devices" in the flag ink opens the
 * confirming sheet.
 */
export const AccountSecurityWell = ({ m, pw }: { m: AccountModel; pw: AccountPasswordModel }) => (
  <GdWellSection icon="lock" title="Security">
    <button type="button" className="lr" aria-haspopup="dialog" onClick={pw.show}>
      <span className="tx">
        <b>{PASSWORD_COPY.title}</b>
        <small ref={useAccountFadeIn(pw.changed)}>
          {pw.changed ? PASSWORD_COPY.rowChanged : PASSWORD_COPY.rowIdle}
        </small>
      </span>
      <GdIcon name="rightArrow" color="currentColor" />
    </button>
    <button
      type="button"
      className="qb"
      aria-busy={m.signingOut}
      onClick={m.signingOut ? undefined : m.signOut}
    >
      <GdRoll value={m.signingOut ? 'Signing out…' : 'Sign out'} />
    </button>
    {m.signOutAllFailure?.isUnsure ? (
      <GdFailureLine id="account-security-line" place="sheet" failure={m.signOutAllFailure} />
    ) : (
      <AccountErrorLine text={m.signOutError || undefined} />
    )}
    <View className="dz">
      <button type="button" className="dzb" aria-haspopup="dialog" onClick={m.openSheet}>
        Sign out of all devices
      </button>
      <small>Ends every session, on this device too.</small>
    </View>
  </GdWellSection>
);
