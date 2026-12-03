import type { QueueEntry } from './today-queue';

/** Web: each row's wrapper carries this id, so the keyboard and the lead hand-off can find its name link. */
export const rowDomId = (key: string) => `today-row-${key.replace(/[^\w-]/g, '-')}`;

const nameLink = (key: string) =>
  document.getElementById(rowDomId(key))?.querySelector<HTMLElement>('[role="link"]') ?? null;

/** Moves focus to a row's name (the new lead, or the J/K target). */
export const focusRow = (key: string) => {
  nameLink(key)?.focus();
};

/** Whether the hand-off may move focus: only from inside the queue's rows, or from nowhere (the body). */
export const focusInQueue = () => {
  const active = document.activeElement;
  return (
    active === null || active === document.body || active.closest('[id^="today-row-"]') !== null
  );
};

// Web finds a row by its id; only native keeps the row's ref.
export const rowRef = (_key: string) => (_node: unknown) => undefined;

/** The row the event came from, or null when focus is outside the queue's rows. */
export const rowIndexOf = (target: unknown, entries: readonly QueueEntry[]): number | null => {
  const row = target instanceof Element ? target.closest('[id^="today-row-"]') : null;
  if (row === null) return null;
  const index = entries.findIndex((e) => rowDomId(e.key) === row.id);
  return index < 0 ? null : index;
};

// Web: the queue's polite live region speaks the message.
export const announce = (_message: string) => undefined;
