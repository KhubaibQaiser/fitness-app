import { AccessibilityInfo, type HostInstance } from 'react-native';
import type { QueueEntry } from './today-queue';

export const rowDomId = (key: string) => `today-row-${key.replace(/[^\w-]/g, '-')}`;

// The rows on screen, by key, from QueueRow's forwarded ref (F5e).
const rows = new Map<string, HostInstance>();

export const rowRef = (key: string) => (node: unknown) => {
  if (node === null) rows.delete(key);
  else rows.set(key, node as HostInstance);
  return undefined;
};

/** Moves the screen reader's focus to a row (the new lead). */
export const focusRow = (key: string) => {
  const row = rows.get(key);
  if (row !== undefined) AccessibilityInfo.sendAccessibilityEvent(row, 'focus');
};

// Native can't read where the screen reader's focus is, so the hand-off always moves it.
export const focusInQueue = () => true;

// Native has no keyboard queue (J/K are web only, spec layout 6).
export const rowIndexOf = (_target: unknown, _entries: readonly QueueEntry[]): number | null =>
  null;

export const chipDomId = (key: string) => `today-chip-${key}`;

// ponytail: native doesn't scroll a pressed chip into view yet; it needs the row's ScrollView ref and each
// chip's measured x. Add it if the iPhone shots show a pressed chip cut off.
export const showChip = (_key: string) => undefined;

/** iOS has no polite live region on a plain view, so the message is announced. */
export const announce = (message: string) => {
  AccessibilityInfo.announceForAccessibility(message);
};
