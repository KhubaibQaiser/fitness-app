/** The Inbox column's DOM id, so the web helpers find it without a ref (`inbox-platform.ts`). */
export const INBOX_COLUMN_ID = 'inbox-column';

/** One notice row's DOM id; Down and Up and the focus returns reach a row by it. */
export const inboxRowDomId = (id: string): string => `inbox-row-${id}`;
