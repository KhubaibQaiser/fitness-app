'use client';

import type { RefObject } from 'react';
import { GdIcon } from '@gymos/ui';

export const PlanDeckCheckRow = ({
  label,
  checked,
  onChange,
  inputRef,
}: {
  label: string;
  checked: boolean;
  onChange: (on: boolean) => void;
  inputRef?: RefObject<HTMLInputElement | null> | undefined;
}) => (
  <label className="ck">
    <input
      ref={inputRef}
      type="checkbox"
      aria-required
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
    />
    <i>
      <GdIcon name="check" use="checkRow" color="currentColor" />
    </i>
    <span>
      {label}
      <span className="req" aria-hidden>
        required
      </span>
    </span>
  </label>
);
