'use client';

import { AppErrorBoundary } from '@gymos/ui';
import type { AuthBase } from './auth-copy';
import { AuthStage } from './components/auth-stage';

/**
 * Sign in, create account and forgot or reset password, in the Glass Deck language (auth design.md, task
 * S01): the brand on the sky and one panel of mid glass whose content changes. `route` is which of the three
 * routes is showing; `onRoute` moves to another.
 */
export const AuthScreen = ({
  onError,
  ...props
}: {
  route: AuthBase;
  onRoute: (base: AuthBase) => void;
  onError?: ((error: Error) => void) | undefined;
}) => (
  <AppErrorBoundary onError={onError}>
    <AuthStage {...props} />
  </AppErrorBoundary>
);
