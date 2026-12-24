'use client';

import { GdIcon } from '@gymos/ui';

export const PlanDeckStamp = () => (
  <>
    <span className="sweep" aria-hidden />
    <span className="stamp" aria-hidden>
      <GdIcon name="check" use="publishStamp" color="currentColor" />
    </span>
  </>
);
