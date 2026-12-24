'use client';

import { IntakeIcon } from './intake-icon';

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
