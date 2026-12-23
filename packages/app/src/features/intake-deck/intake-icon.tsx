'use client';

/** The intake's icons the shared set does not have, or not at these sizes (design 5.20): 24 × 24, `currentColor` strokes, round caps and joins, the file's paths. */
const SHAPES = {
  chat: <path d="M4.5 19.5l1.2-4A7.5 7.5 0 1112 19.5a7.4 7.4 0 01-3.5-.9z" />,
  pulse: <path d="M3.5 12.5h4l2-5 3.5 10 2.5-5h5" />,
  heart: (
    <path d="M12 19.5s-7.5-4.4-7.5-9.7A4.3 4.3 0 0112 7.3a4.3 4.3 0 017.5 2.5c0 5.3-7.5 9.7-7.5 9.7z" />
  ),
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  x: <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />,
  next: <path d="M9.5 6l6 6-6 6" />,
  down: <path d="M6 9.5l6 6 6-6" />,
  warn: <path d="M12 4.5l8.5 15h-17zM12 10v4.5M12 17v.2" />,
  alert: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5v5.5M12 16.3v.2" />
    </>
  ),
  flag: <path d="M6 20.5V4M6 5.5c4-2 6.5 2 11.5 0v7.5c-5 2-7.5-2-11.5 0" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  plus: <path d="M12 5.5v13M5.5 12h13" />,
} as const;

export type IntakeIconName = keyof typeof SHAPES;

export const IntakeIcon = ({
  name,
  size = 20,
  stroke = 1.75,
}: {
  name: IntakeIconName;
  size?: number;
  stroke?: number;
}) => (
  <svg
    className="i"
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth={stroke}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    {SHAPES[name]}
  </svg>
);
