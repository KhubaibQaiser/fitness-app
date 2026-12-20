'use client';

/** The switch row (design 5.9): a `switch` button, its words, the track and the knob that moves 20 px. */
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
