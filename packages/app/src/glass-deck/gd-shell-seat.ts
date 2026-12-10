export type GdShellSeat = {
  key: number;
  sidebar: boolean;
  /** Stays put: the window crossed 1024 with the screen open, or this screen took over from one that showed it. */
  held: boolean;
  enters: boolean;
};

/**
 * Whether the navigation plays its entrance (shared 9.3, 9.33). It enters with its screen. It does not when
 * it is only re-seated (the window crossed 1024), nor when this screen takes over from another that already
 * showed it (`another`, read once, on the screen's first render). A new `key` (the screen enters again)
 * lets it enter again.
 */
export const gdShellSeat = (
  prev: GdShellSeat | null,
  now: { key: number; sidebar: boolean; another: boolean },
): GdShellSeat => {
  if (prev === null)
    return { key: now.key, sidebar: now.sidebar, held: now.another, enters: !now.another };
  if (prev.key !== now.key)
    return { key: now.key, sidebar: now.sidebar, held: false, enters: true };
  const held = prev.held || prev.sidebar !== now.sidebar;
  return { ...prev, sidebar: now.sidebar, held, enters: !held };
};
