'use client';

import { View as RnView } from 'react-native';
import { View } from 'tamagui';
import { GD_FORM } from '@gymos/ui';
import { GdButton } from '../../glass-deck/gd-button';
import { GdCodeCells } from '../../glass-deck/gd-code-cells';
import { GdField } from '../../glass-deck/gd-field';
import { AUTH_FIELDS } from './auth-copy';
import { AuthFooter } from './auth-footer';
import { AuthInfoLine } from './auth-info-line';
import { AuthLink } from './auth-link';
import { AuthNotice } from './auth-notice';
import { AuthSkeleton } from './auth-skeleton';
import { AUTH } from './auth-spec';
import type { AuthController } from './use-auth-screen';

/** Enter in the code input submits (8.2): the shared code cells take no submit handler, so the form listens. Web only. */
const onEnterInCode = (submit: () => void) =>
  ({
    onKeyDown: (event: { key: string; target: unknown }) => {
      const { target } = event;
      if (
        event.key === 'Enter' &&
        target instanceof HTMLInputElement &&
        target.inputMode === 'numeric'
      )
        submit();
    },
  }) as object;

/**
 * What the panel holds (auth design.md 5, 6): the info line on a code step, the content's fields, "Forgot
 * password?" under sign in's password, the notice slot directly above the primary, the primary and the
 * footer row. Before the screen is ready it is the skeleton, which then fades out over the arriving form.
 */
export const AuthForm = ({ a }: { a: AuthController }) => {
  const { state } = a;
  const { view } = state;
  return (
    <>
      <RnView
        ref={a.fit.form}
        {...(a.fit.onFormLayout === undefined ? {} : { onLayout: a.fit.onFormLayout })}
        {...onEnterInCode(a.submit)}
        style={{ gap: GD_FORM.panel.gap, minWidth: 0 }}
      >
        {!a.ready ? (
          <AuthSkeleton shown={a.load.phase === 'skeleton'} />
        ) : (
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
              <AuthNotice key={state.alert.n} notice={state.notice} />
            )}
            {/* The class is for the primary's focus ring. The height is the button's 56 plus its 4 above: the shared
                button's row is `flex: 1`, which in a column of unset height collapses it to its label (build log). */}
            <View
              className="gd-auth-go"
              style={{ height: GD_FORM.go.extraTop + GD_FORM.field.height }}
            >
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
      </RnView>
      {a.load.leaving ? <AuthSkeleton shown leaving /> : null}
    </>
  );
};
