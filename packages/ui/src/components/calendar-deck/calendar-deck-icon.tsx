/**
 * The calendar's icons (shared design.md 9.58 and its prototype's symbols), drawn inline: 24 box, no fill, the
 * stroke in `currentColor`; size and stroke width come from the stylesheet's `.i` rules. Hidden from assistive
 * technology: every icon-only control carries its own name.
 */
export const CAL_ICON_PATHS = {
  calendar:
    'M5 6.5h14a.5.5 0 01.5.5v12a.5.5 0 01-.5.5H5a.5.5 0 01-.5-.5V7a.5.5 0 01.5-.5zM4.5 10.5h15M8.5 4v4M15.5 4v4',
  prev: 'M14.5 6l-6 6 6 6',
  next: 'M9.5 6l6 6-6 6',
  down: 'M6 9.5l6 6 6-6',
  x: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
  warn: 'M12 4.5l8.5 15h-17zM12 10v4.5M12 17v.2',
} as const;

export const CalendarDeckIcon = ({ name }: { name: keyof typeof CAL_ICON_PATHS }) => (
  <svg className="i" viewBox="0 0 24 24" aria-hidden="true">
    <path d={CAL_ICON_PATHS[name]} />
  </svg>
);
