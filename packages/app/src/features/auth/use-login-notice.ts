import { useEffect, useState } from 'react';
import { clearLoginNotice, readLoginNotice } from '../shell/login-notice';
import { showSessionEndedToast } from './session-ended';
import { clearUnconfirmedSignOut, isSignOutUnconfirmed } from './sign-out-notice';

export const useLoginNotice = (isDrawn: boolean): { isUnconfirmed: boolean } => {
  const [arrivedWith] = useState(readLoginNotice);
  const [isUnconfirmed] = useState(
    () => isSignOutUnconfirmed() || arrivedWith === 'sign-out-unconfirmed',
  );

  useEffect(function consumeUnconfirmedSignOut() {
    clearUnconfirmedSignOut();
  }, []);

  useEffect(
    function clearDrawnLoginNotice() {
      if (!isDrawn || readLoginNotice() === null) return;
      clearLoginNotice();
      if (arrivedWith === 'session-ended') showSessionEndedToast();
    },
    [isDrawn, arrivedWith],
  );

  return { isUnconfirmed };
};
