/** The DOM id of row `index`'s wrapper (web), so an arrow key can move focus from row to row. */
export const clientsRowDomId = (index: number): string => `clients-row-${index}`;

/** The DOM id of the list of rows (web). */
export const CLIENTS_LIST_ID = 'clients-list';

/** The column's DOM id (web): inert while a client is open on the phone; the bound of the list's keys beside a page. */
export const CLIENTS_COLUMN_ID = 'clients-column';
