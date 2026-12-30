'use client';

import { useRef, type ComponentRef } from 'react';
import { View as RnView } from 'react-native';
import { Text, View, type TamaguiElement } from 'tamagui';
import { GD_BUTTON } from '@gymos/ui';
import { GdButton } from '../../../../glass-deck/gd-button/gd-button';
import { GdFailureLine } from '../../../../glass-deck/gd-failure-line/gd-failure-line';
import { GdSheet } from '../../../../glass-deck/gd-sheet/gd-sheet';
import { useAuthFormElement } from '../../../auth/use-auth-form-element';
import { PASSWORD_COPY } from '../../account-password';
import type { AccountPasswordModel } from '../../use-account-password';
import { useAccountOpen } from '../use-account-open';
import { AccountPasswordField } from './components/account-password-field';

const BOX = { height: GD_BUTTON.actHeight, radius: GD_BUTTON.actRadius };

export const AccountPasswordSheet = ({
  pw,
  email,
}: {
  pw: AccountPasswordModel;
  email: string | undefined;
}) => {
  const { state } = pw;
  const form = useRef<ComponentRef<typeof RnView>>(null);
  const notice = useAccountOpen<TamaguiElement>(state.notice !== null, state.answers);
  useAuthFormElement(form, state.phase === 'success');
  return (
    <GdSheet
      open={pw.open}
      onClose={pw.close}
      title={PASSWORD_COPY.title}
      hint={PASSWORD_COPY.hint}
      initialFocus={pw.inputs.currentPassword}
    >
      <RnView
        ref={form}
        role="form"
        aria-label={PASSWORD_COPY.title}
        style={{ flexGrow: 1, paddingTop: 16, gap: 16 }}
      >
        <input type="text" autoComplete="username" value={email ?? ''} readOnly hidden />
        <View className={state.notice === null ? 'pwn' : 'pwn on'}>
          {state.notice === null ? null : (
            <View ref={notice} className="pwn-in">
              <GdFailureLine
                id="account-password-line"
                place="sheet"
                failure={{
                  words: [state.notice.text, state.notice.reference].filter(Boolean).join(' '),
                  isUnsure: state.notice.text === PASSWORD_COPY.unconfirmed,
                  attempt: state.answers,
                }}
              />
            </View>
          )}
        </View>
        <AccountPasswordField
          id="account-password-current"
          label="Current password"
          value={state.values.currentPassword}
          onChangeText={pw.edit('currentPassword')}
          error={state.errors.currentPassword}
          answers={state.answers}
          shakeTrigger={state.shakes}
          inputRef={pw.inputs.currentPassword}
          autoComplete="current-password"
          onKeyPress={pw.keyPress}
        />
        <AccountPasswordField
          id="account-password-new"
          label="New password"
          value={state.values.newPassword}
          onChangeText={pw.edit('newPassword')}
          error={state.errors.newPassword}
          helper={PASSWORD_COPY.helper}
          answers={state.answers}
          inputRef={pw.inputs.newPassword}
          autoComplete="new-password"
          onKeyPress={pw.keyPress}
        />
        <View className="pwb">
          <GdButton
            kind="cancel"
            label="Cancel"
            disabled={state.phase !== 'idle'}
            onPress={pw.close}
          />
          <View className="gd-auth-go">
            <GdButton
              kind="primary"
              label={state.retry ? PASSWORD_COPY.retry : PASSWORD_COPY.submit}
              onPress={pw.submit}
              form={{ phase: state.phase, waitingLabel: PASSWORD_COPY.waiting }}
              box={BOX}
            />
          </View>
        </View>
      </RnView>
      <View aria-live="polite" className="pws">
        <Text key={state.answers}>{state.say}</Text>
      </View>
    </GdSheet>
  );
};
