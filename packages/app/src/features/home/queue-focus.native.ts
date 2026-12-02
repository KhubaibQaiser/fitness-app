import { AccessibilityInfo } from 'react-native';
import type { QueueEntry } from './today-queue';

export const rowDomId = (key: string) => `today-row-${key.replace(/[^\w-]/g, '-')}`;

// ponytail: native doesn't move focus to the new lead (the kit's QueueRow exposes no ref); it announces instead. Upgrade when the row forwards one.
export const focusRow = (_key: string) => undefined;

// Native has no keyboard queue (J/K are web only, spec layout 6).
export const rowIndexOf = (_target: unknown, _entries: readonly QueueEntry[]): number | null =>
  null;

/** iOS has no polite live region on a plain view, so the message is announced. */
export const announce = (message: string) => {
  AccessibilityInfo.announceForAccessibility(message);
};
