/**
 * Native: the phone has no DOM focus to move; the screen reader's focus stays where the system put it. Web:
 * `inbox-platform.ts`.
 */

// ponytail: no screen-reader focus return on native yet; the native screen (I2) adds it with its rows' refs.
export const inboxFocusRow = (_id: string): boolean => false;

export const inboxFocusInRows = (_ids: ReadonlySet<string>): boolean => false;

export const inboxFocusOnMarkAll = (): boolean => false;

export const inboxFocusChip = (): void => undefined;

export const inboxFocusNote = (): boolean => false;
