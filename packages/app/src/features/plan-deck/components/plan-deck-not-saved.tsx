'use client';

import { GdIcon } from '@gymos/ui';

export const PlanDeckNotSaved = ({
  line,
  onRetry,
  isWide = false,
}: {
  line: string;
  onRetry: (() => void) | null;
  isWide?: boolean;
}) => (
  <span className={isWide ? 'nf nc6' : 'nf'} role="alert">
    <GdIcon name="alert" use="mark" color="currentColor" />
    <span>{line}</span>
    {onRetry === null ? null : (
      <button type="button" className="lnk" onClick={onRetry}>
        Try again
      </button>
    )}
  </span>
);
