/**
 * Radii by role (shared design.md section 7), only the roles Today and its shared parts use. A round
 * shape (token discs, the ring, the done stamp, the badge, dots) is `GD_RADIUS_ROUND`.
 */
export const GD_RADIUS = {
  /** Card, skeleton, desktop rail tray, detail pane, stand-in panel, form panel; the list tray. */
  large: 28,
  sheet: 32,
  /** Segmented control container and its thumb and buttons. */
  segmented: { track: 22, thumb: 18 },
  /** Phone filter tabs container and its thumb and buttons. */
  filterTabs: { track: 17, thumb: 14 },
  dockPhone: { track: 26, thumb: 22 },
  /** The sidebar and its thumb and rows (9.33). */
  sidebar: { track: 28, thumb: 16 },
  /** Desktop rail row and its cursor; list row and the focus lens. */
  row: 20,
  /** The phone token's outer shape. */
  phoneToken: 22,
  /** Wells, buttons, inputs, text areas, the field well. */
  well: 16,
  /** Phone action buttons on Today. */
  phoneAction: 14,
  /** Drag stamps, plan chip. */
  stamp: 12,
  /** A raised chip (height 24). */
  chip: 12,
  skeletonBar: 8,
  /** Weigh-in chart note pill. */
  notePill: 10,
  /** Waiting-row bars. */
  waitingBar: 7,
} as const;

export const GD_RADIUS_ROUND = 9999;
