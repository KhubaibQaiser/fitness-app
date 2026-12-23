import { gdBreakpoint, type GdBreakpoint } from '@gymos/ui';
import { clientsAddressRead, clientsAddressWrite, type ClientsAddress } from './clients-address';
import { CLIENTS_COLUMN_ID, CLIENTS_LIST_ID, clientsRowDomId } from './clients-ids';
import { clientsMark, clientsMarked } from './clients-kept';

/**
 * Web: the Clients model's reads and writes of the browser (the address, the history entry, the DOM).
 * Native: `.native.ts`, where the same state lives in the screen (design.md 8.3).
 */

/** The chip and the order the address asks for. */
export const clientsViewRead = (): ClientsAddress => clientsAddressRead(window.location.hash);

/** Replaced in place: the chip and the order add no Back steps (8.3). */
export const clientsViewWrite = (view: ClientsAddress): void =>
  window.history.replaceState(
    window.history.state,
    '',
    `${window.location.pathname}${window.location.search}${clientsAddressWrite(view)}`,
  );

/** Marks the list's history entry with the client opened from it, or clears the mark (null). */
export const clientsEntryMark = (id: string | null): void =>
  window.history.replaceState(clientsMark(window.history.state, id), '');

/** Clears the mark of an open that is over, if the entry still carries one. */
export const clientsEntryUnmark = (): void => {
  if (clientsMarked(window.history.state) !== null) clientsEntryMark(null);
};

/** Holds the column inert (no input, out of the reading order) while a client's page is over it. */
export const clientsColumnInert = (inert: boolean): void => {
  const column = document.getElementById(CLIENTS_COLUMN_ID);
  if (column !== null) column.inert = inert;
};

// Two frames: the first lets a scroll move the drawn window, the second finds the row it drew.
export const clientsFocusRow = (index: number): void => {
  requestAnimationFrame(() =>
    requestAnimationFrame(() =>
      document
        .getElementById(clientsRowDomId(index))
        ?.querySelector<HTMLElement>('[role="button"]')
        ?.focus({ preventScroll: true }),
    ),
  );
};

/** Where row `index` is on the screen, from the list's own box; null while the row is not drawn. */
export const clientsRowBox = (
  index: number,
  rowHeight: number,
): { x: number; y: number; width: number; height: number } | null => {
  const list = document.getElementById(CLIENTS_LIST_ID);
  if (list === null || document.getElementById(clientsRowDomId(index)) === null) return null;
  const l = list.getBoundingClientRect();
  return { x: l.left, y: l.top + index * rowHeight, width: l.width, height: rowHeight };
};

/** The column's breakpoint: from the window's width (shared design.md 2). */
export const clientsBreakpoint = (width: number): GdBreakpoint => gdBreakpoint(width);
