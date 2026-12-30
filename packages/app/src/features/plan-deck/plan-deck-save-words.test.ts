import { describe, expect, it } from 'vitest';
import {
  discardChangesWords,
  goesWithTheDraft,
  leaveWords,
  lostWithThePlan,
  movedWords,
  saveBar,
  savedFirst,
} from './plan-deck-save-words';

const QUIET = {
  count: 0,
  undoing: 0,
  isSaving: false,
  isSaved: false,
  failure: null,
  isFromSave: true,
  refusedLine: null,
  isReading: false,
  isUnread: false,
  isOnline: true,
  mayBeSaved: true,
  arrived: 0,
};
const bar = (over: Partial<Parameters<typeof saveBar>[0]>) => saveBar({ ...QUIET, ...over });
const words = (over: Partial<Parameters<typeof saveBar>[0]>) => {
  const b = bar(over);
  return b && [b.line, b.small, b.canDiscard, b.main?.label ?? null];
};

describe('the save bar', () => {
  it('is not there with nothing to save', () => {
    expect(bar({})).toBeNull();
  });

  it.each([
    [1, '1 unsaved change'],
    [2, '2 unsaved changes'],
  ])('counts %i waiting changes', (count, line) => {
    expect(words({ count })).toEqual([line, 'Saved together when you press Save.', true, 'Save']);
  });

  it('says while it saves and when it saved', () => {
    expect(words({ count: 2, isSaving: true })).toEqual([
      'Saving 2 changes…',
      null,
      true,
      'Saving…',
    ]);
    expect(words({ isSaved: true })).toEqual([
      'Saved. The client sees nothing until you publish.',
      null,
      false,
      null,
    ]);
  });

  it('keeps the changes of a save without an answer', () => {
    expect(words({ count: 1, failure: 'unreached' })).toEqual([
      "Not saved: couldn't reach the server.",
      'Your 1 change is still here.',
      true,
      'Try again',
    ]);
  });

  it('names a refused food, after a save and after a check', () => {
    const refused = {
      count: 2,
      failure: 'refused',
      refusedLine: 'Peanut butter in Breakfast.',
    } as const;
    expect(words(refused)).toEqual([
      'Not saved: Peanut butter in Breakfast.',
      'Nothing was saved. Swap or remove it, then save.',
      true,
      'Show the food',
    ]);
    expect(words({ ...refused, isFromSave: false })?.slice(0, 2)).toEqual([
      'Peanut butter in Breakfast.',
      'Swap or remove it, then save.',
    ]);
  });

  it('offers only to load a plan that changed somewhere else', () => {
    expect(words({ count: 2, failure: 'moved' })).toEqual([
      'This plan was changed somewhere else.',
      "Your 2 changes can't be saved on top of it.",
      false,
      'Load the plan again',
    ]);
  });

  it('offers no repeat of a save the server declined', () => {
    expect(words({ count: 2, failure: 'declined' })).toEqual([
      'Not saved: something went wrong.',
      'Your 2 changes are still here. Change one and save again, or discard them.',
      true,
      null,
    ]);
  });

  it('says at 50 that nothing more is taken', () => {
    expect(words({ count: 50 })?.slice(0, 2)).toEqual([
      '50 changes are waiting.',
      'Save them before you change more.',
    ]);
  });

  it('says that it reads the plan again after a discard', () => {
    expect(words({ isReading: true })).toEqual([
      'Reading the plan again…',
      'Your last save had no answer. The page checks whether it arrived.',
      false,
      null,
    ]);
    expect(words({ isReading: true, isOnline: false })?.[1]).toBe(
      'No connection. The page reads the plan when it is back.',
    );
  });

  it('says nothing about a save when none was sent', () => {
    expect(words({ isReading: true, mayBeSaved: false })?.[1]).toBeNull();
    expect(words({ isUnread: true, mayBeSaved: false })?.[1]).toBeNull();
  });

  it('offers to read again after a failed read', () => {
    expect(words({ isUnread: true })).toEqual([
      "The plan couldn't be read again.",
      'Your discarded changes may have been saved after all.',
      false,
      'Try again',
    ]);
  });

  it('says when the discarded save had arrived', () => {
    expect(words({ arrived: 2 })).toEqual([
      'Your 2 discarded changes had already been saved.',
      "They are in the plan now. Change them back if you don't want them.",
      false,
      'Close',
    ]);
    expect(words({ arrived: 1 })?.slice(0, 2)).toEqual([
      'Your discarded change had already been saved.',
      "It is in the plan now. Change it back if you don't want it.",
    ]);
  });

  it.each([
    [3, 2, '2 of them undo the changes you discarded. Those had been saved.'],
    [3, 1, '1 of them undoes the change you discarded. That had been saved.'],
    [1, 1, 'It undoes the change you discarded. That had been saved.'],
  ])('of %i changes, says that %i undo discarded ones', (count, undoing, small) => {
    expect(words({ count, undoing })?.[1]).toBe(small);
  });
});

describe('the words around the bar', () => {
  it('fits one and several changes', () => {
    expect(savedFirst(1)).toBe('Your 1 unsaved change is saved first.');
    expect(savedFirst(2)).toBe('Your 2 unsaved changes are saved first.');
    expect(lostWithThePlan(2)).toBe('Your 2 unsaved changes were not saved.');
    expect(goesWithTheDraft(2)).toBe('Your 2 unsaved changes go with it.');
    expect(discardChangesWords(2).title).toBe('Discard 2 unsaved changes?');
    expect(movedWords(1).line).toBe(
      "Your 1 unsaved change can't be saved on top of it. Loading the plan again drops it.",
    );
    expect(leaveWords(2, false).act).toBe('Discard changes');
    expect(leaveWords(2, true)).toEqual({
      title: 'Leave with unsaved changes?',
      line: 'The save didn\'t work. Your 2 unsaved changes are kept until you sign out or reload, and "Open plan" brings you back to them.',
      act: 'Leave',
    });
  });
});
