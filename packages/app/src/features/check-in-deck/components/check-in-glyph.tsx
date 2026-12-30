'use client';

/**
 * The four shapes the check-in draws that the shared icon set does not have yet (the approved prototype's
 * `prev`, `next`, `chat` and `copy`; 24 box, round caps, stroke 1.75 at 20 px). They move into the shared set
 * (`gd-icon-shapes.ts`) once the shared doc's section 8 records them.
 */
const PATHS = {
  prev: 'M14.5 6l-6 6 6 6',
  next: 'M9.5 6l6 6-6 6',
  chat: 'M4.5 19.5l1.2-4A7.5 7.5 0 1112 19.5a7.4 7.4 0 01-3.5-.9z',
  copy: 'M9 8.5h9a.5.5 0 01.5.5v10a.5.5 0 01-.5.5H9a.5.5 0 01-.5-.5V9a.5.5 0 01.5-.5zM5.5 15.5V5a.5.5 0 01.5-.5h9',
} as const;

export type CheckInGlyphName = keyof typeof PATHS;

export const CheckInGlyph = ({ name, size = 20 }: { name: CheckInGlyphName; size?: number }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={size === 14 ? 2.2 : 1.75}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d={PATHS[name]} />
  </svg>
);
