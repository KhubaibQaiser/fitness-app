'use client';

import { IntakeIcon } from './intake-icon';

/**
 * The error line under a control that is not a field well (a choice, the activity stops): shared 9.11's line, which
 * fades in and drops from −4 px (7.10). Empty, it keeps its id for `aria-describedby` and takes no room.
 */
export const IntakeFieldError = ({ id, error }: { id: string; error: string | undefined }) => (
  <span id={id} className={error === undefined ? 'msg' : 'msg in'}>
    {error === undefined ? null : (
      <>
        <IntakeIcon name="warn" size={16} stroke={2.2} />
        <span>{error}</span>
      </>
    )}
  </span>
);
