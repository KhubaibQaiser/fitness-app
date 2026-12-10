/**
 * Desktop: another client chosen while a page is open (client page design.md 7.4). The list says which page is
 * leaving and which is coming; the leaving page fades its content out, and the coming page starts at the leaving
 * pane's height, keeps the focus in the list and finishes the glass's dip.
 */
export type ClientsSwitch = { from: string; to: string };

let now: ClientsSwitch | null = null;
// The open pane's last measured height on desktop, so the next client's pane grows or shrinks from it.
let paneHeight: number | null = null;
const listeners = new Set<() => void>();

export const clientsSwitchNow = (): ClientsSwitch | null => now;

export const clientsSwitchSet = (next: ClientsSwitch | null): void => {
  now = next;
  listeners.forEach((listener) => listener());
};

/** A page that landed clears the switch only if it is the one the switch goes to (a later switch stays). */
export const clientsSwitchLand = (clientId: string): void => {
  if (now?.to === clientId) clientsSwitchSet(null);
};

/** The open client changed (or the page closed): a switch that is neither landing nor still pending is stale. */
export const clientsSwitchSettle = (open: string | null, pending: string | null): void => {
  if (now !== null && now.to !== open && now.to !== pending) clientsSwitchSet(null);
};

export const clientsSwitchSubscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const clientsPaneHeight = (): number | null => paneHeight;

export const clientsPaneHeightSet = (height: number): void => {
  paneHeight = height;
};
