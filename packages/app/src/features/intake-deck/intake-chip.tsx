'use client';

import { IntakeIcon } from './intake-icon';

export const IntakeChip = ({
  label,
  on,
  onToggle,
}: {
  label: string;
  on: boolean;
  onToggle: () => void;
}) => (
  <button type="button" className="chip" data-press="" aria-pressed={on} onClick={onToggle}>
    <IntakeIcon name="check" size={16} stroke={2.4} />
    {label}
  </button>
);
