'use client';

import { useState } from 'react';
import { View as RnView } from 'react-native';
import { View } from 'tamagui';
import { GD_FORM, gdButtonLook } from '@gymos/ui';
import { GdButton } from '../../glass-deck/gd-button';
import { GdCodeCells } from '../../glass-deck/gd-code-cells';
import { GdField } from '../../glass-deck/gd-field';
import { AUTH_FIELDS } from './auth-copy';
import { AuthFooter } from './auth-footer';
import { AuthInfoLine } from './auth-info-line';
import { AuthLink } from './auth-link';
import { AuthNotice } from './auth-notice';
import { AUTH_HEADING_ID } from './auth-sentence';
import { AuthSkeleton } from './auth-skeleton';
import { AUTH } from './auth-spec';
import type { AuthController } from './use-auth-screen';

/** The primary's own height (shared 9.2), from its spec. */
const PRIMARY_HEIGHT = gdButtonLook('primary', false).height;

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
                <GdField key={field} {...a.field(field)} />
              ),
            )}
            {view === 'signin' ? (
              <RnView
                style={{
                  alignItems: 'flex-end',
                  marginVertical: AUTH.forgotRow.marginY,
                  marginHorizontal: AUTH.forgotRow.marginX,
                }}
              >
                <AuthLink label="Forgot password?" onPress={() => a.go('forgot')} />
              </RnView>
            ) : null}
            {state.notice === null ? null : (
              <AuthNotice
                key={state.alert.n}
                notice={state.notice}
                rise={state.notice !== arrivedWith}
              />
            )}
            {/* The class is for the primary's focus ring. The height works around a fault of the shared button:
                its row is `flex: 1`, merged on the web onto the pressable that has the height, so in a column of
                unset height it collapses to its label. Delete the height when `gd-button.tsx` is fixed. */}
            <View className="gd-auth-go" style={{ height: GD_FORM.go.extraTop + PRIMARY_HEIGHT }}>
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
