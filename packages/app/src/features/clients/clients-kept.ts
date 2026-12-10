import type { RosterCounts } from '@gymos/contracts';
import type { ClientsShow } from './clients-copy';

/** The list as it was when a client was opened: where it was scrolled, the search text, the cursor. */
export type ClientsKept = {
  top: number;
  typed: string;
  cursor: number | null;
  /** The client whose page was opened: the back move returns to its row. */
  openId: string;
};

// In memory only: the search is usually a client's name, which does not belong in an address or in storage (8.3).
let kept: ClientsKept | null = null;

/** Called as a client's page opens, so coming back finds the list exactly where it was (section 4). */
export const clientsKeep = (now: ClientsKept): void => {
  kept = now;
  popped = false;
};

// Whether the last history step (the browser's Back or Forward) landed on the list since a client was opened.
let popped = false;

/** Called on every `popstate` with the path it landed on. */
export const clientsNotePop = (pathname: string): void => {
  popped = pathname === '/clients';
};

/** True when the list was reached by the browser's Back: the back move plays (7.8). By any other way it cuts. */
export const clientsCameBack = (): boolean => popped;

/** The kept list, for the mount that comes back to start from. */
export const clientsKept = (): ClientsKept | null => kept;

/** Once that mount has started from it. */
export const clientsForget = (): void => {
  kept = null;
};

/** Where the chips' last counts are stored: four numbers, so a loading plate's hidden counts take their width. */
export const CLIENTS_COUNTS_KEY = 'gymos.clients.counts.v1';

const CHIPS = ['all', 'attention', 'new', 'onTrack'] as const satisfies readonly ClientsShow[];

export const clientsCountsWrite = (counts: RosterCounts): string =>
  JSON.stringify(Object.fromEntries(CHIPS.map((chip) => [chip, counts[chip]])));

/** The stored counts, or null when none were stored. Anything else stored there is a bug and throws. */
export const clientsCountsRead = (raw: string | null): Record<ClientsShow, number> | null => {
  if (raw === null) return null;
  const read: unknown = JSON.parse(raw);
  const whole = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;
  if (typeof read !== 'object' || read === null || Array.isArray(read))
    throw new Error('clientsCountsRead: not an object');
  const from = read as Record<string, unknown>;
  const out = {} as Record<ClientsShow, number>;
  for (const chip of CHIPS) {
    const n = from[chip];
    if (!whole(n)) throw new Error(`clientsCountsRead: bad count for ${chip}`);
    out[chip] = n;
  }
  return out;
};
