import type { RosterCounts } from '@gymos/contracts';
import type { ClientsShow } from './clients-copy';

/** The list as it was when a client was opened: where it was scrolled, the search text, the cursor. */
export type ClientsKept = {
  top: number;
  typed: string;
  cursor: number | null;
  /** The client whose page was opened: the back move returns to its row. */
  openId: string;
  /** Set once a client page has landed from this keep, so a later link to the same client is not taken for it. */
  landed?: boolean;
};

// In memory only: the search is usually a client's name, which does not belong in an address or in storage (8.3).
let kept: ClientsKept | null = null;

/** Called as a client's page opens, so coming back finds the list exactly where it was (section 4). */
export const clientsKeep = (now: ClientsKept): void => {
  kept = now;
};

const MARK = 'gymosOpenClient';

/**
 * The list's history entry, marked with the client opened from it (or unmarked with null). The browser's Back
 * lands on the marked entry, so the back move plays (7.8); any other way to the list makes a new entry and cuts.
 * What the router keeps in the entry stays.
 */
export const clientsMark = (state: unknown, id: string | null): Record<string, unknown> => {
  const { [MARK]: _was, ...rest } =
    typeof state === 'object' && state !== null ? (state as Record<string, unknown>) : {};
  return id === null ? rest : { ...rest, [MARK]: id };
};

/** The client a history entry is marked with, or null. */
export const clientsMarked = (state: unknown): string | null => {
  const id =
    typeof state === 'object' && state !== null ? (state as Record<string, unknown>)[MARK] : null;
  return typeof id === 'string' ? id : null;
};

/**
 * Whether the client page mounting for `id` was opened from the list: its entry carries the mark, or this is the
 * first landing after the list kept `id`. A later arrival by a link (the keep is stale) is not, so its Back goes
 * to /clients instead of the browser's Back.
 */
export const clientsLanded = (id: string, state: unknown): boolean => {
  if (clientsMarked(state) === id) return true;
  if (kept?.openId !== id || kept.landed === true) return false;
  kept.landed = true;
  return true;
};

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
