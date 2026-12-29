import { MOST_CHANGES } from './plan-deck-changes';
import type { ChangesFailure } from './plan-deck-changes-failure';
import { plural } from './plan-deck-view';

export const FULL = {
  line: `${MOST_CHANGES} changes are waiting.`,
  small: 'Save them before you change more.',
} as const;
export const FULL_LINE = `${FULL.line} ${FULL.small}`;
export const NOT_CHECKED = "Not checked: couldn't reach the server.";
export const NOT_SAVED_YET = 'Not saved yet. Press Done, then Save.';
export const AMOUNT_WAITS = 'Save first, then change this amount.';
export const SWAP_WAITS = 'Save first, then swap this food.';
export const CHANGES_DISCARDED = 'Changes discarded. The draft is as it was last saved.';

const changes = (n: number) => plural(n, 'change');
const unsaved = (n: number) => plural(n, 'unsaved change');
const are = (n: number) => (n === 1 ? 'is' : 'are');

export const savedFirst = (n: number): string => `Your ${unsaved(n)} ${are(n)} saved first.`;
export const lostWithThePlan = (n: number): string =>
  `Your ${unsaved(n)} ${n === 1 ? 'was' : 'were'} not saved.`;
export const goesWithTheDraft = (n: number): string =>
  `Your ${unsaved(n)} ${n === 1 ? 'goes' : 'go'} with it.`;

export const discardChangesWords = (n: number) => ({
  title: `Discard ${unsaved(n)}?`,
  line: 'The draft goes back to how it was last saved. The draft itself stays.',
});
export const movedWords = (n: number) => ({
  title: 'This plan was changed somewhere else',
  line: `Your ${unsaved(n)} can't be saved on top of it. Loading the plan again drops ${n === 1 ? 'it' : 'them'}.`,
});
export const leaveWords = (n: number, isKept: boolean) =>
  isKept
    ? {
        title: 'Leave with unsaved changes?',
        line: `The save didn't work. Your ${unsaved(n)} ${are(n)} kept until you sign out or reload, and "Open plan" brings you back to ${n === 1 ? 'it' : 'them'}.`,
        act: 'Leave',
      }
    : {
        title: 'Discard your changes?',
        line: `${unsaved(n)} to this draft ${n === 1 ? 'has' : 'have'} not been saved. The draft itself stays as it was last saved.`,
        act: 'Discard changes',
      };

const undoesDiscarded = (n: number, undoing: number): string =>
  undoing > 1
    ? `${undoing} of them undo the changes you discarded. Those had been saved.`
    : n === 1
      ? 'It undoes the change you discarded. That had been saved.'
      : '1 of them undoes the change you discarded. That had been saved.';

type Main = 'save' | 'again' | 'show' | 'load' | 'read' | 'close';
type Mark = 'dot' | 'check' | 'alert' | 'told' | null;
export type SaveBar = {
  kind: 'waiting' | 'saving' | 'saved' | 'reading' | 'unread' | 'arrived' | ChangesFailure['kind'];
  mark: Mark;
  line: string;
  small: string | null;
  canDiscard: boolean;
  main: { act: Main; label: string } | null;
};
const MAIN = {
  save: { act: 'save', label: 'Save' },
  again: { act: 'again', label: 'Try again' },
  show: { act: 'show', label: 'Show the food' },
  load: { act: 'load', label: 'Load the plan again' },
  read: { act: 'read', label: 'Try again' },
  close: { act: 'close', label: 'Close' },
} as const;

type Read = {
  isReading: boolean;
  isUnread: boolean;
  isOnline: boolean;
  mayBeSaved: boolean;
  arrived: number;
  isSaved: boolean;
};

const emptyBar = (s: Read): SaveBar | null => {
  if (s.isReading)
    return {
      kind: 'reading',
      mark: 'dot',
      line: 'Reading the plan again…',
      small: !s.isOnline
        ? 'No connection. The page reads the plan when it is back.'
        : s.mayBeSaved
          ? 'Your last save had no answer. The page checks whether it arrived.'
          : null,
      canDiscard: false,
      main: null,
    };
  if (s.isUnread)
    return {
      kind: 'unread',
      mark: 'alert',
      line: "The plan couldn't be read again.",
      small: s.mayBeSaved ? 'Your discarded changes may have been saved after all.' : null,
      canDiscard: false,
      main: MAIN.read,
    };
  if (s.arrived > 0)
    return {
      kind: 'arrived',
      mark: 'told',
      line:
        s.arrived === 1
          ? 'Your discarded change had already been saved.'
          : `Your ${s.arrived} discarded changes had already been saved.`,
      small:
        s.arrived === 1
          ? "It is in the plan now. Change it back if you don't want it."
          : "They are in the plan now. Change them back if you don't want them.",
      canDiscard: false,
      main: MAIN.close,
    };
  return s.isSaved
    ? {
        kind: 'saved',
        mark: 'check',
        line: 'Saved. The client sees nothing until you publish.',
        small: null,
        canDiscard: false,
        main: null,
      }
    : null;
};

export const saveBar = ({
  count: n,
  undoing,
  isSaving,
  failure,
  isFromSave,
  refusedLine,
  ...read
}: Read & {
  count: number;
  undoing: number;
  isSaving: boolean;
  failure: ChangesFailure['kind'] | null;
  isFromSave: boolean;
  refusedLine: string | null;
}): SaveBar | null => {
  if (n === 0) return emptyBar(read);
  if (isSaving)
    return {
      kind: 'saving',
      mark: 'dot',
      line: `Saving ${changes(n)}…`,
      small: null,
      canDiscard: true,
      main: { act: 'save', label: 'Saving…' },
    };
  if (failure === 'moved')
    return {
      kind: 'moved',
      mark: 'alert',
      line: 'This plan was changed somewhere else.',
      small: `Your ${changes(n)} can't be saved on top of it.`,
      canDiscard: false,
      main: MAIN.load,
    };
  if (failure === 'unreached')
    return {
      kind: 'unreached',
      mark: 'alert',
      line: "Not saved: couldn't reach the server.",
      small: `Your ${changes(n)} ${are(n)} still here.`,
      canDiscard: true,
      main: MAIN.again,
    };
  if (failure === 'refused' && refusedLine !== null)
    return {
      kind: 'refused',
      mark: 'alert',
      line: isFromSave ? `Not saved: ${refusedLine}` : refusedLine,
      small: isFromSave
        ? 'Nothing was saved. Swap or remove it, then save.'
        : 'Swap or remove it, then save.',
      canDiscard: true,
      main: MAIN.show,
    };
  if (failure !== null)
    return {
      kind: 'declined',
      mark: 'alert',
      line: 'Not saved: something went wrong.',
      small:
        n === 1
          ? 'Your 1 change is still here. Change it and save again, or discard it.'
          : `Your ${n} changes are still here. Change one and save again, or discard them.`,
      canDiscard: true,
      main: null,
    };
  const isFull = n >= MOST_CHANGES;
  return {
    kind: 'waiting',
    mark: null,
    line: isFull ? FULL.line : unsaved(n),
    small: isFull
      ? FULL.small
      : undoing > 0
        ? undoesDiscarded(n, undoing)
        : 'Saved together when you press Save.',
    canDiscard: true,
    main: MAIN.save,
  };
};
