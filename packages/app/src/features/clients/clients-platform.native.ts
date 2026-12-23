import type { GdBreakpoint } from '@gymos/ui';
import { clientsAddressRead, type ClientsAddress } from './clients-address';

/**
 * Native: the phone apps keep the chip and the order in the screen's state, with no address (design.md 8.3).
 * There is no history entry to mark, no DOM and no keys. Web: `clients-platform.ts`.
 */

/** The defaults: no address to read. */
export const clientsViewRead = (): ClientsAddress => clientsAddressRead('');

export const clientsViewWrite = (_view: ClientsAddress): void => undefined;

export const clientsEntryMark = (_id: string | null): void => undefined;

export const clientsEntryUnmark = (): void => undefined;

// ponytail: the native screen (C2) reads the model's `away` for its own pointer and accessibility hiding.
export const clientsColumnInert = (_inert: boolean): void => undefined;

// ponytail: no screen-reader focus return on native yet; the native screen (C2 to C5) adds it with its rows' refs.
export const clientsFocusRow = (_index: number): void => undefined;

// ponytail: no grow-from-row move on native until client page v2 (S05 PR D): the open page asks and gets no box.
export const clientsRowBox = (
  _index: number,
  _rowHeight: number,
): { x: number; y: number; width: number; height: number } | null => null;

/** The phone layout at every native width, an iPad's included (O409 Q2), as native Today's `bp="phone"`. */
export const clientsBreakpoint = (_width: number): GdBreakpoint => 'phone';
