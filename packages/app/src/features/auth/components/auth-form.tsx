'use client';

import { useState } from 'react';
import { View as RnView } from 'react-native';
import { View } from 'tamagui';
import { GD_FORM } from '@gymos/ui';
import { GdButton } from '../../../glass-deck/gd-button/gd-button';
import { GdCodeCells } from '../../../glass-deck/gd-code-cells/gd-code-cells';
import { GdField } from '../../../glass-deck/gd-field/gd-field';
import { AUTH_FIELDS } from '../auth-copy';
import { AUTH } from '../auth-spec';
import { HumanCheckSlot } from '../human-check/human-check-slot';
import { ForgetEmail } from '../remember-email/forget-email';
import { SignInLinks } from '../remember-email/sign-in-links';
import type { AuthController } from '../use-auth-screen';
import { AuthFooter } from './auth-footer';
import { AuthInfoLine } from './auth-info-line';
import { AuthNotice } from './auth-notice';
import { AUTH_HEADING_ID } from './auth-sentence';
import { AuthSkeleton } from './auth-skeleton';

/**
 * What the panel holds (auth design.md 5, 6): the info line on a code step, the content's fields, "Forgot
 * password?" under sign in's password, the notice slot directly above the primary, the primary and the
 * footer row. Before the screen is ready it is the skeleton, which then fades out, in place, over the arriving form.
 */
export const AuthForm = ({ a }: { a: AuthController }) => {
  const { state } = a;
  // The notice this content arrived with, if any: the form is mounted anew with each content.
  const [arrivedWith] = useState(state.notice);
  const { view } = state;
  const isRemembered = state.remembered !== '';
  const forgetEmail = {
    node: <ForgetEmail shown={isRemembered} onPress={a.forgetEmail} />,
    inputPadEnd: isRemembered
      ? AUTH.forgetEmail.inputPadEnd
      : GD_FORM.field.inputPadding.horizontal,
  };
  return (
    <>
      <RnView
        ref={a.fit.form}
        role="form"
        aria-labelledby={AUTH_HEADING_ID}
        {...(a.fit.onFormLayout === undefined ? {} : { onLayout: a.fit.onFormLayout })}
        style={{ gap: GD_FORM.panel.gap, minWidth: 0 }}
      >
        {!a.ready ? null : (
          <>
            {view === 'code' || view === 'reset' ? (
              <AuthInfoLine reset={view === 'reset'} email={state.email} />
            ) : null}
            {AUTH_FIELDS[view].map((field) =>
              field === 'code' ? (
                <GdCodeCells key={field} {...a.code()} />
              ) : (
                <GdField
                  key={field}
                  {...a.field(field)}
                  {...(view === 'signin' && field === 'email' ? { trailing: forgetEmail } : {})}
                />
              ),
            )}
            {view === 'signin' ? (
              <SignInLinks
                remember={state.remember}
                onRemember={a.remember}
                onForgot={() => a.go('forgot')}
              />
            ) : null}
            {state.notice === null ? null : (
              <AuthNotice
                key={state.alert.n}
                notice={state.notice}
                rise={state.notice !== arrivedWith}
              />
            )}
            <HumanCheckSlot check={a.humanCheck} />
            {/* The class is for the primary's focus ring. */}
            <View className="gd-auth-go">
              <GdButton
                kind="primary"
                label={a.buttonLabel}
                onPress={a.submit}
                form={{ phase: state.phase, waitingLabel: a.waitingLabel }}
              />
            </View>
            <AuthFooter view={view} resending={state.resending} onGo={a.go} />
          </>
        )}
        {/* One skeleton, in the same place before and during the hand-over, so its breath goes on as it fades. */}
        {!a.ready || a.load.leaving ? (
          <AuthSkeleton shown={a.load.phase !== 'hold'} leaving={a.load.leaving} />
        ) : null}
      </RnView>
    </>
  );
};
