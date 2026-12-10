export type GdShellSeat = {
  sidebar: boolean;
  /** Stays put: the window crossed 1024 with the shell open. */
  held: boolean;
  enters: boolean;
};

/**
 * Whether the navigation plays its entrance (shared 9.3, 9.33). It enters once, when the shell first seats
 * it (a sign-in or a hard load). It does not when it is only re-seated: the window crossed 1024.
 */
export const gdShellSeat = (prev: GdShellSeat | null, sidebar: boolean): GdShellSeat => {
  if (prev === null) return { sidebar, held: false, enters: true };
  const held = prev.held || prev.sidebar !== sidebar;
  return { sidebar, held, enters: !held };
};
