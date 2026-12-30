/** The key that toggles the compact sidebar (9.33). It is not taken by the palette ("K", "/") or the roster ("/"). */
export const GD_SIDEBAR_TOGGLE_KEY = '[';

/**
 * The toggle button's accessible name, `aria-expanded` and tooltip for a state (9.33): expanded is the full
 * sidebar. The tooltip names the key.
 */
export const gdSidebarToggle = (compact: boolean) => {
  const name = compact ? 'Expand sidebar' : 'Collapse sidebar';
  return { name, expanded: !compact, tip: `${name} (${GD_SIDEBAR_TOGGLE_KEY})` };
};
