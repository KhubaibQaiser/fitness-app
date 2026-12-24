/**
 * The Glass Deck icons Today uses, with the exact shapes of shared design.md section 8 (view box `0 0 24 24`,
 * `fill:none`, `stroke:currentColor`, round caps and joins). The shape strings are the doc's, character
 * for character; `gd-icon-paths.test.ts` reads the doc and compares each one. A new Glass Deck set beside
 * `icon-set`, not an edit to it.
 */
export const GD_ICON_SHAPES = {
  flag: '<path d="M5 21V4.500M5 5c4-2.500 7 2.500 13 0v9c-6 2.500-9-2.500-13 0"/>',
  clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>',
  doc: '<path d="M7 3.500h7l4 4V20a.500.500 0 01-.500.500h-10.500a.500.500 0 01-.500-.500V4a.500.500 0 01.500-.500zM14 3.500v4h4M9.500 12.500h5M9.500 16h5"/>',
  check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>',
  up: '<path d="M12 19.500v-15M6 10.500l6-6 6 6"/>',
  /** The doc's `right`; renamed because the repo bans physical direction names as keys. */
  rightArrow: '<path d="M4.500 12h15M13.500 6l6 6-6 6"/>',
  today:
    '<path d="M3.500 6.500l1.800 1.800L8.500 5M3.500 13l1.800 1.800L8.500 11.500M12 7h8.500M12 13.500h8.500M4 19.500h16.500"/>',
  users:
    '<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20c.6-3.600 3.200-5.500 6.500-5.500s5.900 1.900 6.500 5.500M16 4.800a3.500 3.500 0 010 6.400M18.500 14.900c1.700.8 2.700 2.500 3 5.100"/>',
  tools:
    '<path d="M3.500 7h9M17.500 7h3M3.500 17h3M11.500 17h9"/><circle cx="15" cy="7" r="2.500"/><circle cx="9" cy="17" r="2.500"/>',
  turn: '<path d="M12 3.500v17M8.500 8l-4 4 4 4M15.500 8l4 4-4 4"/>',
  scale:
    '<path d="M6 4.500h12a1.500 1.500 0 011.500 1.500v12a1.500 1.500 0 01-1.500 1.500H6A1.500 1.500 0 014.500 18V6A1.500 1.500 0 016 4.500zM8.500 10.500a5 5 0 017 0M12 11l1.300-2.600"/>',
  note: '<path d="M5.500 5h13a1 1 0 011 1v9.500a1 1 0 01-1 1H12l-4 3.500v-3.500H5.500a1 1 0 01-1-1V6a1 1 0 011-1z"/>',
  ne: '<path d="M6.500 17.500l11-11M9 6.500h8.500V15"/>',
  se: '<path d="M6.500 6.500l11 11M17.500 9v8.500H9"/>',
  flat: '<path d="M5 12h14"/>',
  user: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="10" r="3"/><path d="M6.300 19c1.100-2.300 3.200-3.500 5.700-3.500s4.600 1.200 5.700 3.500"/>',
  alert: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500v5.500M12 16.300v.2"/>',
  /** Auth's `warn`: `alert` with the dot starting at 16.2 (the field error icon, 9.11). */
  warn: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500v5.500M12 16.200v.100"/>',
  caution: '<path d="M12 4.500l8.500 15h-17zM12 10v4.500M12 17v.2"/>',
  off: '<path d="M3 9.500a13 13 0 014.500-2.800M11 5.600a13 13 0 0110 3.900M6.500 13a8 8 0 013.600-2M14.500 11.400a8 8 0 013 1.600M12 17.500v.100M4.500 4.500l15 15"/>',
  /** The doc's `left`, renamed as `rightArrow` is. */
  leftArrow: '<path d="M19.500 12h-15M10.500 6l-6 6 6 6"/>',
  mail: '<path d="M4.500 6.500h15a1 1 0 011 1v9a1 1 0 01-1 1h-15a1 1 0 01-1-1v-9a1 1 0 011-1zM4 7.500l8 6 8-6"/>',
  lock: '<path d="M7 10.500h10a1.500 1.500 0 011.500 1.500v6a1.500 1.500 0 01-1.500 1.500H7A1.500 1.500 0 015.500 18v-6A1.500 1.500 0 017 10.500zM8.500 10.500V8a3.500 3.500 0 017 0v2.500"/>',
  search: '<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  /** Tools: the help button, the accordion's chevron, the Activity and Calories wells (section 8). */
  help: '<circle cx="12" cy="12" r="8.500"/><path d="M9.500 9.700a2.500 2.500 0 114 2c-.900.600-1.500 1.100-1.500 2.100M12 16.400v.2"/>',
  down: '<path d="M6 9.500l6 6 6-6"/>',
  bolt: '<path d="M13 3.500L5.500 13.500H11l-1 7 7.500-10H12z"/>',
  /** Tools' `target` (section 8's note, open point 50) and the client page's `food` (9.27), outside the table. */
  target:
    '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="4.500"/><path d="M12 11.900v.2"/>',
  food: '<path d="M7 3.500v6.500a2.500 2.500 0 005 0V3.500M9.500 3.500v17M17 20.500v-7c-1.700-.500-2.500-2-2.500-4.500 0-3 1-5 2.500-5.500z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  inbox:
    '<path d="M3.500 13.500l2.600-7.900a1.500 1.500 0 011.400-1.100h9a1.500 1.500 0 011.400 1.100l2.600 7.900v4.500a1.500 1.500 0 01-1.500 1.500H5A1.500 1.500 0 013.500 18zM3.500 13.500h5l1 2.500h5l1-2.500h5"/>',
  sort: '<path d="M8 4.500v15M4 8.500l4-4 4 4M16 19.500v-15M12 15.500l4 4 4-4"/>',
  /**
   * `sun` and `moon` are drawn for the theme toggle (PR A5). The doc's icon table gained their path data
   * (Inbox, 2026-12-09); the test checks them against it and keeps them off the box edge for the round caps.
   */
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600l1.400 1.400M17 17l1.400 1.400M5.600 18.400L7 17M17 7l1.400-1.400"/>',
  moon: '<path d="M20.100 12.700A8.100 8.100 0 1 1 11.300 3.900 6.300 6.300 0 0 0 20.100 12.700z"/>',
  /**
   * The client page's own symbols (shared 9.27's table, outside section 8's): its chevron `left` (named
   * `chevronLeft`: the doc's `left` here is auth's arrow), `dots` (its stroke 3 is on the path; drawn with
   * the `dots` use), the menu's `edit`, `phone` and `dl`, and Journey's `path`.
   */
  chevronLeft: '<path d="M14.500 5.500L8 12l6.500 6.500"/>',
  dots: '<path d="M5.500 12h.01M12 12h.01M18.500 12h.01" stroke-width="3"/>',
  edit: '<path d="M4.500 19.500l1-4L16 5a2.100 2.100 0 013 3L8.500 18.500zM14.500 6.500l3 3"/>',
  phone:
    '<path d="M8.300 4.500H6.500a2 2 0 00-2 2.200c.600 6.700 6.100 12.200 12.800 12.800a2 2 0 002.200-2v-1.800a1 1 0 00-.700-.950l-3.200-1a1 1 0 00-1 .250l-1.300 1.300a9.500 9.500 0 01-4.600-4.600l1.300-1.300a1 1 0 00.250-1l-1-3.200a1 1 0 00-.950-.700z"/>',
  dl: '<path d="M12 4.500v11M7 11l5 5 5-5M5 19.500h14"/>',
  path: '<path d="M4 18c3 0 4-3 6-6s3-6 6-6h4M16.500 3l3.500 3-3.500 3"/>',
  /** The rich text field's list tools (shared 9.26, 9.27). */
  ul: '<path d="M9.500 7h10M9.500 12h10M9.500 17h10M5 7h.010M5 12h.010M5 17h.010"/>',
  /** The Plan screen's Versions well heading (plan design 5.6, `plan-v5.html`'s `i-trend`). */
  trend: '<path d="M4 19.500h16.500M5 15l4.500-5 3.500 3 6-7.500M15 5.500h4v4"/>',
  minus: '<path d="M5.500 12h13"/>',
  swap: '<path d="M4.500 8.500h14M15 5l3.500 3.500L15 12M19.500 15.500h-14M9 12l-3.500 3.500L9 19"/>',
  ol: '<path d="M10.500 7h9M10.500 12h9M10.500 17h9M4.500 5.500l1.250-.750V9M4.250 14.750c0-1.400 2.500-1.300 2.500.100 0 1-2.500 1.650-2.500 3.150h2.500"/>',
} as const;

export type GdIconName = keyof typeof GD_ICON_SHAPES;
