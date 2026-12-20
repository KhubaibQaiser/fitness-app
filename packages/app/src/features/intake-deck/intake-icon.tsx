'use client';

/** The intake's icons (design 5.20): 24 × 24, `currentColor` strokes, round caps and joins, the file's paths. */
const SHAPES = {
  user: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="10" r="3" />
      <path d="M6.3 19c1.1-2.3 3.2-3.5 5.7-3.5s4.6 1.2 5.7 3.5" />
    </>
  ),
  chat: <path d="M4.5 19.5l1.2-4A7.5 7.5 0 1112 19.5a7.4 7.4 0 01-3.5-.9z" />,
  scale: (
    <path d="M6 4.5h12A1.5 1.5 0 0119.5 6v12a1.5 1.5 0 01-1.5 1.5H6A1.5 1.5 0 014.5 18V6A1.5 1.5 0 016 4.5zM8.5 9a5 5 0 017 0M12 11.5l1.5-2" />
  ),
  pulse: <path d="M3.5 12.5h4l2-5 3.5 10 2.5-5h5" />,
  target: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <path d="M12 11.9v.2" />
    </>
  ),
  heart: (
    <path d="M12 19.5s-7.5-4.4-7.5-9.7A4.3 4.3 0 0112 7.3a4.3 4.3 0 017.5 2.5c0 5.3-7.5 9.7-7.5 9.7z" />
  ),
  alert: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5v5.5M12 16.3v.2" />
    </>
  ),
  food: (
    <path d="M7 3.5v6.5a2.5 2.5 0 005 0V3.5M9.5 3.5v17M17 20.5v-7c-1.7-.5-2.5-2-2.5-4.5 0-3 1-5 2.5-5.5z" />
  ),
  edit: <path d="M4.5 19.5l1-4L16 5l3 3L8.5 18.5zM14 7l3 3" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  forward: <path d="M4.5 12h15M13.5 6l6 6-6 6" />,
  x: <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />,
  down: <path d="M6 9.5l6 6 6-6" />,
  warn: <path d="M12 4.5l8.5 15h-17zM12 10v4.5M12 17v.2" />,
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
