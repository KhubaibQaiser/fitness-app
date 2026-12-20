import { INBOX_WORDS } from './inbox-copy';
import { INBOX_COLUMN_ID, inboxRowDomId } from './inbox-ids';

/**
 * Web: the Inbox model's reads and writes of the DOM, which is where the keyboard's focus lives (design.md 9.3).
 * Native: `.native.ts`, where there is no DOM focus to move.
 */

const column = () => document.getElementById(INBOX_COLUMN_ID);

/** Focuses a row by its id; false when it is not drawn. */
export const inboxFocusRow = (id: string): boolean => {
  const el = document.getElementById(inboxRowDomId(id));
  el?.focus();
  return el !== null;
};

/** Whether the keyboard focus is inside one of these rows (or its mark button). */
export const inboxFocusInRows = (ids: ReadonlySet<string>): boolean => {
  const active = document.activeElement;
  return [...ids].some(
    (id) => (active?.closest(`[data-ibx-id="${CSS.escape(id)}"]`) ?? null) !== null,
  );
};

/** Whether the focus is on "Mark all read". */
export const inboxFocusOnMarkAll = (): boolean =>
  document.activeElement?.getAttribute('aria-label') === INBOX_WORDS.markAll;

/** Focuses the pressed filter chip. */
export const inboxFocusChip = (): void =>
  column()?.querySelector<HTMLElement>('[role=group] [aria-pressed=true]')?.focus();

/** Focuses the note's primary button; false when there is no note. */
export const inboxFocusNote = (): boolean => {
  const button = column()?.querySelector<HTMLElement>('[role=status] [role=button]');
  button?.focus();
  return button !== undefined && button !== null;
};
