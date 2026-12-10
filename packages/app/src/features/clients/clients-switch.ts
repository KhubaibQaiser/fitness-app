/**
 * Desktop: another client chosen while a page is open (client page design.md 7.4). The list says which page is
 * leaving and which is coming; the leaving page fades its content out, and the coming page starts at the leaving
 * pane's height, keeps the focus in the list and finishes the glass's dip.
 */
export type ClientsSwitch = { from: string; to: string };

let now: ClientsSwitch | null = null;
// Desktop: the client whose page is closing (fading out), so the list's "No client selected" fades back in with it.
let closing: string | null = null;
// Phone: the client the list just opened by a tap, so its page grows out of the row (once).
let opening: string | null = null;
type RowBox = { x: number; y: number; width: number; height: number };
// Phone: the mounted list's answer to "where is this client's row", in window coordinates.
let rowBox: ((id: string) => RowBox | null) | null = null;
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

export const clientsClosingNow = (): string | null => closing;

export const clientsClosingSet = (clientId: string | null): void => {
  closing = clientId;
  listeners.forEach((listener) => listener());
};

export const clientsSwitchSubscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const clientsOpeningSet = (clientId: string | null): void => {
  opening = clientId;
};

/** True once for the client the list opened; the page's move starts from its row. */
export const clientsOpeningTake = (clientId: string): boolean => {
  if (opening !== clientId) return false;
  opening = null;
  return true;
};

/** The list registers how to find a row's box while it is mounted; the returned function unregisters it. */
export const clientsRowBoxSet = (find: (id: string) => RowBox | null): (() => void) => {
  rowBox = find;
  return () => {
    if (rowBox === find) rowBox = null;
  };
};

/** The client's row in window coordinates, or null when the list or the row is not drawn. */
export const clientsRowBox = (clientId: string): RowBox | null => rowBox?.(clientId) ?? null;
