/** The toggle button's accessible name and `aria-expanded` for a state (9.33): expanded is the full sidebar. */
export const gdSidebarToggle = (compact: boolean) => ({
  name: compact ? 'Expand sidebar' : 'Collapse sidebar',
  expanded: !compact,
});
