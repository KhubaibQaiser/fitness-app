'use client';

export const IntakeSwitchRow = ({
  label,
  on,
  onToggle,
}: {
  label: string;
  on: boolean;
  onToggle: () => void;
}) => (
  <button type="button" role="switch" aria-checked={on} className="swr" onClick={onToggle}>
    <b>{label}</b>
    <i aria-hidden />
  </button>
);
