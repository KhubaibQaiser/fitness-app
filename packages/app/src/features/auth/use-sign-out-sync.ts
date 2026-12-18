'use client';

import { useEffect } from 'react';
import { configureApiClient, retryPendingSignOut } from '@gymos/contracts';
import { isWeb } from '@gymos/platform';
import { setSessionPresence } from '../shell/session-presence';
import { useAfterSessionChange } from '../shell/use-after-session-change';
import {
  onWebAuthFailure,
  registerSessionEndedReplace,
  sessionEndedElsewhere,
} from './session-ended';
import { onSessionEndedElsewhere, onSignOutElsewhere } from './sign-out-channel';

/**
 * Keeps sign-out whole across loads and tabs (ADR-0029 Z5): on load, a sign-out that never reached the API is
 * sent now; when another tab signs out, this one forgets the session (presence off clears the query cache) and
 * goes to /login. A failed refresh in another tab posts `session-ended` (ADR-0030): the same leave, plus the
 * session sentence. That listener does not post again. A deliberate Sign out still does not show the sentence.
 *
 * On web, this also registers `router.replace` and `onAuthFailure` while rendering, before child queries.
 * The refresh callback is not a hook. Native keeps the callback `configureMobileApiClient` passes; this
 * only runs in the browser, and `configureApiClient` merges so omitted keys stay.
 */
export const useSignOutSync = (): void => {
  const afterSessionChange = useAfterSessionChange();
  if (isWeb && typeof window !== 'undefined') {
    registerSessionEndedReplace((href) => {
      afterSessionChange(href);
    });
    configureApiClient({ onAuthFailure: onWebAuthFailure });
  }

  useEffect(() => {
    void retryPendingSignOut();
  }, []);

  useEffect(
    () =>
      onSignOutElsewhere(() => {
        setSessionPresence(false);
        afterSessionChange('/login');
      }),
    [afterSessionChange],
  );

  useEffect(
    () => onSessionEndedElsewhere(() => sessionEndedElsewhere(afterSessionChange)),
    [afterSessionChange],
  );
};
