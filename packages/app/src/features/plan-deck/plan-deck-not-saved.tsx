'use client';

import { GdIcon } from '@gymos/ui';

export const PlanDeckNotSaved = ({
  line,
  onRetry,
}: {
  line: string;
  onRetry: (() => void) | null;
}) => (
  <span className="nf" role="alert">
    <GdIcon name="alert" use="mark" color="currentColor" />
    <span>{line}</span>
    {onRetry === null ? null : (
      <button type="button" className="lnk" onClick={onRetry}>
        Try again
      </button>
    )}
  </span>
);
