/**
 * Size and stroke by use (shared design.md section 8): the stroke grows as the icon shrinks, so the drawn
 * weight stays near 1.5 px. Two sizes have two strokes (24 px: 2.4 and 1.75; 14 px: 2.2 and 2.4), so the
 * stroke is chosen by use, never by size alone. Only the uses Today and its shared parts have.
 */
export const GD_ICON_USES = {
  /** The check in the done stamp. */
  doneStamp: { size: 48, stroke: 2.4 },
  /** The check drawn in a primary button on success. */
  buttonCheck: { size: 24, stroke: 2.4 },
  /** The icon in an empty or error note's disc. */
  noteDisc: { size: 24, stroke: 1.75 },
  /** Dock icons. */
  dock: { size: 22, stroke: 1.75 },
  /** Default: buttons, token state icons. */
  default: { size: 20, stroke: 1.75 },
  /** The `plus` in the header button ("New client"). */
  headerPlus: { size: 18, stroke: 2 },
  toast: { size: 18, stroke: 2.4 },
  toastClose: { size: 16, stroke: 2.2 },
  outOfDate: { size: 12, stroke: 2.8 },
  searchAction: { size: 18, stroke: 1.75 },
  /** The client page's `plus` in "Add note" (shared 9.27). */
  addNote: { size: 16, stroke: 1.75 },
  /** Kind icon in the card strip, the turn glyph. */
  kind: { size: 16, stroke: 2.2 },
  /** The client page's `dots` in its round header button: the doc sets stroke 3 on the path (9.27). */
  dots: { size: 16, stroke: 3 },
  stepCheck: { size: 14, stroke: 2.6 },
  /** Well headings. */
  wellHeading: { size: 14, stroke: 2.2 },
  /** List row status icons (`flag`, `clock`, `se`), the order button's `sort`. */
  listStatus: { size: 14, stroke: 2.2 },
  /** The `x` in the search well's clear button (9.17). */
  clearSearch: { size: 14, stroke: 2.4 },
  /** The Plan option row's and sheet total's `check` and `alert` marks (plan design 5.5, 5.8). */
  mark: { size: 12, stroke: 2.4 },
  /** The check row's check (9.53). */
  checkRow: { size: 14, stroke: 3 },
  /** The check in Plan's publish stamp (plan design 7.7). */
  publishStamp: { size: 34, stroke: 2.4 },
  /** Token badge, weigh-in direction glyph. */
  badge: { size: 12, stroke: 2.75 },
} as const;

export type GdIconUse = keyof typeof GD_ICON_USES;
